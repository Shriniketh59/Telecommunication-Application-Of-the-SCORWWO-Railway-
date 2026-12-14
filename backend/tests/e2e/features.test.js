/**
 * End-to-end tests for: notices, public directory + PDF, complaint feedback,
 * assignment / SLA / escalation / staff scope, reports, admin users and 2FA.
 * Needs a migrated DB and the Python search service (same as workflow.test.js).
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');

const sms = [];
const smsServer = http.createServer((req, res) => {
  let b = '';
  req.on('data', (c) => (b += c));
  req.on('end', () => {
    sms.push(JSON.parse(b));
    res.end('ok');
  });
});

let api;
let base;
let prisma;
let authenticator;
const suffix = String(Date.now()).slice(-7);
const LANDLINE = `0977${suffix}`;
const MOBILE = '9123456789';
const pw = `Feat${crypto.randomBytes(5).toString('hex')}A1`;
const ids = { admins: [], landline: null, notices: [] };

function client() {
  const jar = new Map();
  return {
    jar,
    async req(method, path, { json, headers = {} } = {}) {
      const h = { ...headers };
      if (jar.size) h.Cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
      if (jar.has('rly_csrf') && method !== 'GET') h['X-CSRF-Token'] = jar.get('rly_csrf');
      let body;
      if (json !== undefined) {
        h['Content-Type'] = 'application/json';
        body = JSON.stringify(json);
      }
      const res = await fetch(base + path, { method, headers: h, body });
      for (const c of res.headers.getSetCookie()) {
        const [k, v] = c.split(';')[0].split('=');
        if (!v) jar.delete(k);
        else jar.set(k, v);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      let data;
      try {
        data = JSON.parse(buf.toString('utf8'));
      } catch {
        data = buf;
      }
      return { status: res.status, data, headers: res.headers };
    },
  };
}

async function signIn(c, username, password = pw) {
  const r = await c.req('POST', '/api/auth/login', { json: { identifier: username, password } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r;
}

const superA = client();
const adminA = client();
const staffA = client();
const viewerA = client();
let staffId;
let complaintId;
let complaintNumber;

before(async () => {
  await new Promise((r) => smsServer.listen(0, '127.0.0.1', r));
  process.env.NODE_ENV = 'test';
  process.env.OTP_DELIVERY = 'webhook';
  process.env.SMS_WEBHOOK_URL = `http://127.0.0.1:${smsServer.address().port}/sms`;
  process.env.ADMIN_NOTIFY_WEBHOOK_URL = '';
  prisma = require('../../src/config/prisma');
  ({ authenticator } = require('otplib'));
  const { hashPassword } = require('../../src/services/authService');
  const { createApp } = require('../../src/app');
  const passwordHash = await hashPassword(pw);
  for (const role of ['SUPER_ADMIN', 'ADMIN', 'STAFF', 'VIEWER']) {
    const a = await prisma.admin.create({
      data: { username: `f_${role.toLowerCase()}_${suffix}`, email: `f_${role.toLowerCase()}_${suffix}@test.local`, passwordHash, role },
    });
    ids.admins.push(a.id);
    if (role === 'STAFF') staffId = a.id;
  }
  const l = await prisma.landline.create({
    data: {
      landlineNumber: LANDLINE,
      department: 'Feature Test Dept',
      officeName: 'Feature Test Office',
      railwayDivision: 'Feature Division',
      location: 'Feature Location',
      latitude: 16.5175,
      longitude: 80.6198,
    },
  });
  ids.landline = l.id;
  api = createApp().listen(0, '127.0.0.1');
  await new Promise((r) => api.once('listening', r));
  base = `http://127.0.0.1:${api.address().port}`;
  await signIn(superA, `f_super_admin_${suffix}`);
  await signIn(adminA, `f_admin_${suffix}`);
  await signIn(staffA, `f_staff_${suffix}`);
  await signIn(viewerA, `f_viewer_${suffix}`);
});

after(async () => {
  if (prisma) {
    await prisma.notice.deleteMany({ where: { id: { in: ids.notices } } });
    await prisma.complaint.deleteMany({ where: { landlineId: ids.landline } });
    await prisma.landline.deleteMany({ where: { id: ids.landline } });
    const created = await prisma.admin.findMany({ where: { username: { startsWith: `f_new_${suffix}` } }, select: { id: true } });
    const all = [...ids.admins, ...created.map((c) => c.id)];
    await prisma.auditLog.deleteMany({ where: { adminId: { in: all } } });
    await prisma.notice.deleteMany({ where: { createdById: { in: all } } });
    await prisma.admin.deleteMany({ where: { id: { in: all } } });
    await prisma.$disconnect();
  }
  api?.close();
  smsServer.close();
});

// ---------------- Notices ----------------
test('notices: admins publish, public sees only live ones, viewer cannot manage', async () => {
  const draft = await adminA.req('POST', '/api/admin/notices', { json: { title: `Draft ${suffix}`, body: 'Not yet live', status: 'DRAFT' } });
  assert.equal(draft.status, 201);
  ids.notices.push(draft.data.notice.id);
  const live = await adminA.req('POST', '/api/admin/notices', {
    json: { title: `Live ${suffix}`, body: 'Maintenance on Sunday', category: 'CIRCULAR', status: 'PUBLISHED', linkUrl: '/complaint', isPinned: true },
  });
  assert.equal(live.status, 201);
  ids.notices.push(live.data.notice.id);
  assert.ok(live.data.notice.publishedAt);

  const bad = await adminA.req('POST', '/api/admin/notices', { json: { title: 'XSS', body: 'x'.repeat(5), linkUrl: 'javascript:alert(1)' } });
  assert.equal(bad.status, 400);

  const pub = client();
  const list = await pub.req('GET', '/api/notices?pageSize=50');
  assert.ok(list.data.items.some((n) => n.title === `Live ${suffix}`));
  assert.ok(!list.data.items.some((n) => n.title === `Draft ${suffix}`), 'drafts are hidden');
  const ticker = await pub.req('GET', '/api/notices/ticker');
  assert.ok(ticker.data.items.some((n) => n.title === `Live ${suffix}`));
  assert.equal((await pub.req('GET', `/api/notices/${draft.data.notice.id}`)).status, 404);

  assert.equal((await viewerA.req('POST', '/api/admin/notices', { json: { title: 'No', body: 'Nope nope' } })).status, 403);

  const unpublish = await adminA.req('PUT', `/api/admin/notices/${live.data.notice.id}`, { json: { status: 'DRAFT' } });
  assert.equal(unpublish.status, 200);
  assert.ok(!(await pub.req('GET', '/api/notices/ticker')).data.items.some((n) => n.title === `Live ${suffix}`));
});

// ---------------- Directory ----------------
test('public directory lists public lines with coordinates and downloads a PDF', async () => {
  const pub = client();
  const r = await pub.req('GET', '/api/directory?division=Feature%20Division');
  assert.equal(r.status, 200);
  const row = r.data.items.find((x) => x.landlineNumber === LANDLINE);
  assert.ok(row);
  assert.equal(row.latitude, 16.5175);
  assert.equal(row.isPublic, undefined, 'internal flags not exposed');

  const pdf = await pub.req('GET', '/api/directory/pdf?division=Feature%20Division');
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  assert.equal(pdf.data.subarray(0, 5).toString(), '%PDF-');

  const search = await pub.req('GET', `/api/search?q=${LANDLINE}`);
  assert.equal(search.data.results[0].latitude, 16.5175, 'search returns coordinates for the map');
});

// ---------------- Assignment, SLA, staff ----------------
test('complaints get an SLA due date; admin assigns to staff; staff sees only own', async () => {
  const pub = client();
  const c = await pub.req('POST', '/api/complaints', {
    json: { landlineNumber: LANDLINE, mobileNumber: MOBILE, complaintCategory: 'LANDLINE_NOT_WORKING', description: 'Completely dead line since morning.' },
  });
  assert.equal(c.status, 201);
  complaintNumber = c.data.complaint.complaintNumber;
  const row = await prisma.complaint.findUnique({ where: { complaintNumber } });
  complaintId = row.id;
  const hours = (row.dueAt - row.createdAt) / 3600000;
  assert.ok(Math.abs(hours - 24) < 0.01, 'LANDLINE_NOT_WORKING has a 24h target');

  // Staff cannot see or update it before assignment
  assert.equal((await staffA.req('GET', `/api/admin/complaints/${complaintId}`)).status, 404);
  assert.equal((await staffA.req('PATCH', `/api/admin/complaints/${complaintId}`, { json: { status: 'IN_PROGRESS' } })).status, 403);

  const assignable = await adminA.req('GET', '/api/admin/complaints/assignable');
  assert.ok(assignable.data.items.some((a) => a.id === staffId));

  const assign = await adminA.req('PATCH', `/api/admin/complaints/${complaintId}`, { json: { assignedToId: staffId } });
  assert.equal(assign.status, 200, JSON.stringify(assign.data));
  assert.equal(assign.data.complaint.assignedTo.id, staffId);

  const mine = await staffA.req('GET', '/api/admin/complaints?pageSize=100');
  assert.ok(mine.data.items.every((x) => x.assignedTo?.id === staffId), 'staff only sees own complaints');
  assert.ok(mine.data.items.some((x) => x.id === complaintId));

  // Staff cannot reassign, but can work the complaint
  assert.equal((await staffA.req('PATCH', `/api/admin/complaints/${complaintId}`, { json: { assignedToId: null } })).status, 403);
  const work = await staffA.req('PATCH', `/api/admin/complaints/${complaintId}`, { json: { status: 'IN_PROGRESS', internalRemarks: 'On site' } });
  assert.equal(work.status, 200);
});

test('escalation flags overdue complaints once and notifies admins', async () => {
  await prisma.complaint.update({ where: { id: complaintId }, data: { dueAt: new Date(Date.now() - 60_000) } });
  const overdue = await adminA.req('GET', '/api/admin/complaints?overdue=true&pageSize=100');
  assert.ok(overdue.data.items.some((x) => x.id === complaintId && x.overdue));

  const { runEscalation } = require('../../src/services/complaintService');
  assert.ok((await runEscalation()) >= 1);
  const again = await runEscalation();
  const row = await prisma.complaint.findUnique({ where: { id: complaintId } });
  assert.ok(row.escalatedAt);
  const notes = await prisma.adminNotification.findMany({ where: { complaintId, type: 'SLA_BREACH' } });
  assert.equal(notes.length, 1, `escalates once (second run escalated ${again})`);

  const dash = await adminA.req('GET', '/api/admin/dashboard');
  assert.ok(dash.data.complaints.overdue >= 1);
});

// ---------------- Feedback ----------------
test('citizen can rate a resolved complaint once', async () => {
  const pub = client();
  await pub.req('POST', '/api/track/request-otp', { json: { complaintNumber, mobileNumber: MOBILE } });
  let otp = sms.at(-1).message.match(/is (\d{6})/)[1];
  let v = await pub.req('POST', '/api/track/verify', { json: { complaintNumber, mobileNumber: MOBILE, otp } });
  assert.equal(v.data.complaint.canGiveFeedback, false);
  assert.deepEqual(v.data.complaint.coordinates, { lat: 16.5175, lng: 80.6198 });
  assert.equal((await pub.req('POST', '/api/track/feedback', { json: { rating: 5 } })).status, 400, 'not resolved yet');

  await staffA.req('PATCH', `/api/admin/complaints/${complaintId}`, { json: { status: 'RESOLVED', resolutionRemarks: 'Line restored.' } });
  const row = await prisma.complaint.findUnique({ where: { id: complaintId } });
  assert.ok(row.resolvedAt, 'resolvedAt recorded');

  assert.equal((await pub.req('POST', '/api/track/feedback', { json: { rating: 9 } })).status, 400);
  const ok = await pub.req('POST', '/api/track/feedback', { json: { rating: 4, comment: 'Quick fix, thanks' } });
  assert.equal(ok.status, 201, JSON.stringify(ok.data));
  assert.equal(ok.data.complaint.feedback.rating, 4);
  assert.equal((await pub.req('POST', '/api/track/feedback', { json: { rating: 5 } })).status, 409, 'only once');

  const other = client();
  assert.equal((await other.req('POST', '/api/track/feedback', { json: { rating: 1 } })).status, 401, 'needs OTP verification');

  const detail = await adminA.req('GET', `/api/admin/complaints/${complaintId}`);
  assert.equal(detail.data.complaint.feedback.rating, 4);
});

// ---------------- Reports ----------------
test('reports: totals, monthly, SLA compliance and ratings; staff blocked', async () => {
  const today = new Date().toISOString().slice(0, 10);
  const r = await adminA.req('GET', `/api/admin/reports?from=2000-01-01&to=${today}`);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.ok(r.data.totals.registered >= 1);
  assert.ok(r.data.totals.resolved >= 1);
  assert.ok(r.data.monthly.length >= 1);
  assert.ok(r.data.feedback.count >= 1);
  assert.ok(r.data.topLandlines.length >= 1 && r.data.topLandlines.every((t, i, a) => i === 0 || a[i - 1].count >= t.count), 'top lines sorted by count');
  assert.equal(typeof r.data.totals.slaCompliancePercent, 'number');

  assert.equal((await staffA.req('GET', '/api/admin/reports')).status, 403);
  assert.equal((await adminA.req('GET', '/api/admin/reports?from=2026-12-31&to=2026-01-01')).status, 400);
  const csv = await adminA.req('GET', '/api/admin/reports/export');
  assert.match(csv.headers.get('content-type'), /text\/csv/);
});

// ---------------- Admin users ----------------
test('super admin creates accounts with a temporary password that must be changed', async () => {
  assert.equal((await adminA.req('GET', '/api/admin/users')).status, 403);
  const created = await superA.req('POST', '/api/admin/users', {
    json: { username: `f_new_${suffix}`, email: `f_new_${suffix}@test.local`, role: 'STAFF' },
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  const temp = created.data.temporaryPassword;
  assert.match(temp, /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{14}$/);

  const newbie = client();
  await signIn(newbie, `f_new_${suffix}`, temp);
  const blocked = await newbie.req('GET', '/api/admin/dashboard');
  assert.equal(blocked.status, 403, 'must change password first');
  const me = await newbie.req('GET', '/api/auth/me');
  assert.equal(me.data.admin.mustChangePassword, true);
  const changed = await newbie.req('POST', '/api/auth/change-password', { json: { currentPassword: temp, newPassword: `Changed${suffix}Ab1` } });
  assert.equal(changed.status, 200);
  await signIn(newbie, `f_new_${suffix}`, `Changed${suffix}Ab1`);
  assert.equal((await newbie.req('GET', '/api/admin/dashboard')).status, 200);

  const id = created.data.admin.id;
  const off = await superA.req('PATCH', `/api/admin/users/${id}`, { json: { isActive: false } });
  assert.equal(off.status, 200);
  assert.equal((await newbie.req('GET', '/api/admin/dashboard')).status, 401, 'deactivation ends the session');

  const selfDemote = await superA.req('PATCH', `/api/admin/users/${ids.admins[0]}`, { json: { role: 'ADMIN' } });
  assert.equal(selfDemote.status, 400);

  const reset = await superA.req('POST', `/api/admin/users/${id}/reset-password`);
  assert.equal(reset.status, 200);
  assert.ok(reset.data.temporaryPassword);
});

// ---------------- Two-step login ----------------
test('2FA: setup, enable, two-step login, wrong code rejected, disable', async () => {
  const setup = await adminA.req('POST', '/api/auth/2fa/setup');
  assert.equal(setup.status, 200);
  assert.match(setup.data.qrDataUrl, /^data:image\/png;base64,/);
  const secret = setup.data.secret;

  assert.equal((await adminA.req('POST', '/api/auth/2fa/enable', { json: { code: '000000' } })).status, 400);
  const enable = await adminA.req('POST', '/api/auth/2fa/enable', { json: { code: authenticator.generate(secret) } });
  assert.equal(enable.status, 200, JSON.stringify(enable.data));

  const c = client();
  const step1 = await c.req('POST', '/api/auth/login', { json: { identifier: `f_admin_${suffix}`, password: pw } });
  assert.equal(step1.data.requires2fa, true);
  assert.ok(!c.jar.has('rly_admin'), 'no session before the second step');
  assert.equal((await c.req('POST', '/api/auth/login/2fa', { json: { challenge: step1.data.challenge, code: '123456' } })).status, 401);
  const step2 = await c.req('POST', '/api/auth/login/2fa', { json: { challenge: step1.data.challenge, code: authenticator.generate(secret) } });
  assert.equal(step2.status, 200, JSON.stringify(step2.data));
  assert.ok(c.jar.has('rly_admin'));
  assert.equal(step2.data.admin.totpEnabled, true);

  const disable = await c.req('POST', '/api/auth/2fa/disable', { json: { password: pw, code: authenticator.generate(secret) } });
  assert.equal(disable.status, 200);
  const plain = client();
  const r = await plain.req('POST', '/api/auth/login', { json: { identifier: `f_admin_${suffix}`, password: pw } });
  assert.ok(r.data.admin, 'normal login again');
});
