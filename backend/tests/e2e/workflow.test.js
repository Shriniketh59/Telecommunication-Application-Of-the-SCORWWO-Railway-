/**
 * End-to-end API workflow test. Runs the Express app in-process against a real,
 * migrated PostgreSQL database and a running Python search service.
 *
 *   npm run test:e2e
 *
 * OTP delivery is pointed at a local fake SMS gateway so the test can read the code.
 * All records created here are removed at the end.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');

const sms = [];
const smsServer = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    sms.push(JSON.parse(body));
    res.end('ok');
  });
});

let api;
let base;
let prisma;
const created = { landlineIds: [], adminIds: [] };
const suffix = String(Date.now()).slice(-7);
const LANDLINE = `0999${suffix}`; // 11 digits, unique per run
const MOBILE = '9876543210';
const adminPassword = `Test${crypto.randomBytes(6).toString('hex')}A1`;
const adminUsername = `e2e_admin_${suffix}`;
const viewerUsername = `e2e_viewer_${suffix}`;

/** Tiny cookie jar per "browser". */
function client() {
  const jar = new Map();
  return {
    jar,
    async req(method, path, { json, form, headers = {} } = {}) {
      const h = { ...headers };
      if (jar.size) h.Cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
      if (jar.has('rly_csrf') && method !== 'GET') h['X-CSRF-Token'] = jar.get('rly_csrf');
      let body;
      if (json) {
        h['Content-Type'] = 'application/json';
        body = JSON.stringify(json);
      } else if (form) body = form;
      const res = await fetch(base + path, { method, headers: h, body });
      for (const c of res.headers.getSetCookie()) {
        const [pair] = c.split(';');
        const [k, v] = pair.split('=');
        if (v === '' || /Expires=Thu, 01 Jan 1970/i.test(c)) jar.delete(k);
        else jar.set(k, v);
      }
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
      return { status: res.status, data, headers: res.headers };
    },
  };
}

before(async () => {
  await new Promise((r) => smsServer.listen(0, '127.0.0.1', r));
  process.env.NODE_ENV = 'test';
  process.env.OTP_DELIVERY = 'webhook';
  process.env.SMS_WEBHOOK_URL = `http://127.0.0.1:${smsServer.address().port}/sms`;
  process.env.ADMIN_NOTIFY_WEBHOOK_URL = '';

  prisma = require('../../src/config/prisma');
  const { hashPassword } = require('../../src/services/authService');
  const { createApp } = require('../../src/app');

  const passwordHash = await hashPassword(adminPassword);
  const a = await prisma.admin.create({
    data: { username: adminUsername, email: `${adminUsername}@test.local`, passwordHash, role: 'ADMIN' },
  });
  const v = await prisma.admin.create({
    data: { username: viewerUsername, email: `${viewerUsername}@test.local`, passwordHash, role: 'VIEWER' },
  });
  created.adminIds.push(a.id, v.id);

  api = createApp().listen(0, '127.0.0.1');
  await new Promise((r) => api.once('listening', r));
  base = `http://127.0.0.1:${api.address().port}`;
});

after(async () => {
  if (prisma) {
    const complaints = await prisma.complaint.findMany({ where: { landlineId: { in: created.landlineIds } }, select: { id: true } });
    await prisma.complaint.deleteMany({ where: { id: { in: complaints.map((c) => c.id) } } });
    await prisma.landline.deleteMany({ where: { id: { in: created.landlineIds } } });
    await prisma.landline.deleteMany({ where: { landlineNumber: { startsWith: `0998${suffix}` } } });
    await prisma.auditLog.deleteMany({ where: { adminId: { in: created.adminIds } } });
    await prisma.admin.deleteMany({ where: { id: { in: created.adminIds } } });
    await prisma.$disconnect();
  }
  api?.close();
  smsServer.close();
});

const admin = client();
const viewer = client();
let landlineId;
let complaintNumber;
let complaintId;

test('admin APIs reject unauthenticated requests', async () => {
  const pub = client();
  assert.equal((await pub.req('GET', '/api/admin/dashboard')).status, 401);
  assert.equal((await pub.req('POST', '/api/admin/landlines', { json: {} })).status, 401);
  assert.equal((await pub.req('GET', '/api/admin/complaints')).status, 401);
});

test('there is no public admin sign-up route', async () => {
  const pub = client();
  const r = await pub.req('POST', '/api/auth/register', { json: { username: 'x', password: 'y' } });
  assert.equal(r.status, 404);
});

test('login fails with wrong password and succeeds with correct one', async () => {
  const bad = await admin.req('POST', '/api/auth/login', { json: { identifier: adminUsername, password: 'wrong-password' } });
  assert.equal(bad.status, 401);

  const ok = await admin.req('POST', '/api/auth/login', { json: { identifier: adminUsername, password: adminPassword } });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.admin.role, 'ADMIN');
  assert.ok(admin.jar.get('rly_admin'), 'auth cookie set');
  assert.ok(admin.jar.get('rly_csrf'), 'csrf cookie set');
  const setCookie = ok.headers.getSetCookie().find((c) => c.startsWith('rly_admin='));
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Strict/i);

  const me = await admin.req('GET', '/api/auth/me');
  assert.equal(me.data.admin.username, adminUsername);
});

test('state-changing admin request without CSRF token is rejected', async () => {
  const r = await fetch(`${base}/api/admin/landlines`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: `rly_admin=${admin.jar.get('rly_admin')}` },
    body: JSON.stringify({}),
  });
  assert.equal(r.status, 403);
});

test('admin creates a landline; duplicates and invalid data are rejected', async () => {
  const body = {
    landlineNumber: `${LANDLINE.slice(0, 4)}-${LANDLINE.slice(4)}`,
    department: 'Signal & Telecom',
    officeName: 'E2E Test Office',
    railwayDivision: 'Test Division',
    location: 'Test Location',
    section: 'Room 1',
  };
  const r = await admin.req('POST', '/api/admin/landlines', { json: body });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.equal(r.data.landline.landlineNumber, LANDLINE, 'number normalized');
  landlineId = r.data.landline.id;
  created.landlineIds.push(landlineId);

  const dup = await admin.req('POST', '/api/admin/landlines', { json: body });
  assert.equal(dup.status, 409);

  const check = await admin.req('GET', `/api/admin/landlines/check-duplicate?number=${LANDLINE}`);
  assert.equal(check.data.duplicate, true);

  const invalid = await admin.req('POST', '/api/admin/landlines', { json: { ...body, landlineNumber: '12ab' } });
  assert.equal(invalid.status, 400);
});

test('viewer role cannot modify landlines', async () => {
  const login = await viewer.req('POST', '/api/auth/login', { json: { identifier: viewerUsername, password: adminPassword } });
  assert.equal(login.status, 200);
  const r = await viewer.req('PATCH', `/api/admin/landlines/${landlineId}/status`, { json: { operationalStatus: 'INACTIVE' } });
  assert.equal(r.status, 403);
  const list = await viewer.req('GET', '/api/admin/landlines?q=E2E');
  assert.equal(list.status, 200);
});

test('public search finds the landline (exact + partial) through the Python service', async () => {
  const pub = client();
  const exact = await pub.req('GET', `/api/search?q=${LANDLINE}`);
  assert.equal(exact.status, 200, JSON.stringify(exact.data));
  assert.equal(exact.data.exactMatch, true);
  assert.equal(exact.data.results[0].landlineNumber, LANDLINE);
  assert.equal(exact.data.results[0].matchType, 'exact');

  const partial = await pub.req('GET', `/api/search?q=${LANDLINE.slice(3, 9)}`);
  assert.ok(partial.data.results.some((x) => x.landlineNumber === LANDLINE));

  const suggest = await pub.req('GET', `/api/search/suggest?q=${LANDLINE.slice(0, 6)}`);
  assert.ok(suggest.data.suggestions.some((x) => x.landlineNumber === LANDLINE));

  const invalid = await pub.req('GET', '/api/search?q=%3Cscript%3E');
  assert.equal(invalid.status, 400);

  const byName = await pub.req('GET', '/api/search?q=E2E%20Test%20Office');
  assert.equal(byName.status, 200);
  assert.ok(byName.data.results.some((x) => x.landlineNumber === LANDLINE && x.matchType === 'name'));
});

test('hidden (non-public) landlines are not returned by public search', async () => {
  await admin.req('PUT', `/api/admin/landlines/${landlineId}`, { json: { isPublic: false } });
  const pub = client();
  const r = await pub.req('GET', `/api/search?q=${LANDLINE}`);
  assert.equal(r.data.total, 0);
  await admin.req('PUT', `/api/admin/landlines/${landlineId}`, { json: { isPublic: true } });
});

test('complaint registration validates input and returns a complaint ID', async () => {
  const pub = client();
  const bad = await pub.req('POST', '/api/complaints', {
    json: { landlineNumber: LANDLINE, mobileNumber: '12345', complaintCategory: 'OTHER', description: 'short' },
  });
  assert.equal(bad.status, 400);

  const unknown = await pub.req('POST', '/api/complaints', {
    json: { landlineNumber: '01111111111', mobileNumber: MOBILE, complaintCategory: 'OTHER', description: 'Line is completely dead since morning.' },
  });
  assert.equal(unknown.status, 404);

  const form = new FormData();
  form.set('landlineNumber', LANDLINE);
  form.set('mobileNumber', `+91 ${MOBILE}`);
  form.set('complaintCategory', 'LANDLINE_NOT_WORKING');
  form.set('description', 'No dial tone on this landline since yesterday evening.');
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4b00000000049454e44ae426082', 'hex');
  form.set('attachment', new Blob([png], { type: 'image/png' }), 'photo.png');

  const ok = await pub.req('POST', '/api/complaints', { form });
  assert.equal(ok.status, 201, JSON.stringify(ok.data));
  complaintNumber = ok.data.complaint.complaintNumber;
  assert.match(complaintNumber, /^RLY-CMP-\d{4}-\d{4,}$/);
  assert.equal(ok.data.complaint.status, 'SUBMITTED');

  // Fake file (wrong magic bytes) is rejected
  const fake = new FormData();
  for (const [k, v] of form.entries()) if (k !== 'attachment') fake.set(k, v);
  fake.set('attachment', new Blob([Buffer.from('not really a png')], { type: 'image/png' }), 'x.png');
  const rejected = await pub.req('POST', '/api/complaints', { form: fake });
  assert.equal(rejected.status, 400);
});

test('complaint appears on the admin dashboard with a notification', async () => {
  const list = await admin.req('GET', `/api/admin/complaints?q=${complaintNumber}`);
  assert.equal(list.status, 200);
  assert.equal(list.data.items.length, 1);
  complaintId = list.data.items[0].id;
  assert.equal(list.data.items[0].mobileNumber, MOBILE, 'admin sees decrypted mobile');

  const viewerList = await viewer.req('GET', `/api/admin/complaints?q=${complaintNumber}`);
  assert.equal(viewerList.data.items[0].mobileNumber, `******${MOBILE.slice(-4)}`, 'viewer sees masked mobile');

  const notes = await admin.req('GET', '/api/admin/notifications');
  assert.ok(notes.data.items.some((n) => n.complaint?.complaintNumber === complaintNumber));

  const dash = await admin.req('GET', '/api/admin/dashboard');
  assert.ok(dash.data.complaints.total >= 1);
  assert.ok(dash.data.landlines.total >= 1);

  const att = await fetch(`${base}/api/admin/complaints/${complaintId}/attachment`, {
    headers: { Cookie: `rly_admin=${admin.jar.get('rly_admin')}` },
  });
  assert.equal(att.status, 200);
  assert.equal(att.headers.get('content-type'), 'image/png');
});

test('tracking: wrong mobile gets the same generic response and no OTP', async () => {
  const pub = client();
  const before = sms.length;
  const wrong = await pub.req('POST', '/api/track/request-otp', { json: { complaintNumber, mobileNumber: '9123456780' } });
  const missing = await pub.req('POST', '/api/track/request-otp', { json: { complaintNumber: 'RLY-CMP-2026-9999', mobileNumber: MOBILE } });
  assert.equal(wrong.status, 200);
  assert.equal(missing.status, 200);
  assert.equal(wrong.data.message, missing.data.message);
  assert.equal(sms.length, before, 'no SMS sent for non-matching details');

  const noOtp = await pub.req('GET', '/api/track/complaint');
  assert.equal(noOtp.status, 401);
});

test('tracking: OTP verification, wrong OTP attempts, and single use', async () => {
  const pub = client();
  const r = await pub.req('POST', '/api/track/request-otp', { json: { complaintNumber, mobileNumber: MOBILE } });
  assert.equal(r.status, 200);
  const otp = sms.at(-1).message.match(/is (\d{6})/)[1];
  assert.equal(sms.at(-1).to, `+91${MOBILE}`);

  const wrongCode = otp === '000000' ? '111111' : '000000';
  const wrong = await pub.req('POST', '/api/track/verify', { json: { complaintNumber, mobileNumber: MOBILE, otp: wrongCode } });
  assert.equal(wrong.status, 400);
  assert.match(wrong.data.error, /attempt/);

  const ok = await pub.req('POST', '/api/track/verify', { json: { complaintNumber, mobileNumber: MOBILE, otp } });
  assert.equal(ok.status, 200, JSON.stringify(ok.data));
  assert.equal(ok.data.complaint.complaintNumber, complaintNumber);
  assert.equal(ok.data.complaint.status, 'SUBMITTED');
  assert.equal(ok.data.complaint.timeline.length, 1);
  assert.equal(ok.data.complaint.mobileNumber, undefined, 'mobile not exposed');

  const reuse = await pub.req('POST', '/api/track/verify', { json: { complaintNumber, mobileNumber: MOBILE, otp } });
  assert.equal(reuse.status, 400, 'OTP is single-use');

  const refreshed = await pub.req('GET', '/api/track/complaint');
  assert.equal(refreshed.status, 200);
});

test('admin status workflow, remarks, history and transition rules', async () => {
  const toReview = await admin.req('PATCH', `/api/admin/complaints/${complaintId}`, {
    json: { status: 'UNDER_REVIEW', internalRemarks: 'Assigned to S&T lineman', resolutionRemarks: 'We are looking into it.' },
  });
  assert.equal(toReview.status, 200, JSON.stringify(toReview.data));

  const badJump = await admin.req('PATCH', `/api/admin/complaints/${complaintId}`, { json: { status: 'CLOSED' } });
  assert.equal(badJump.status, 400, 'UNDER_REVIEW -> CLOSED not allowed');

  const rejectNoReason = await admin.req('PATCH', `/api/admin/complaints/${complaintId}`, { json: { status: 'REJECTED' } });
  assert.equal(rejectNoReason.status, 400);

  await admin.req('PATCH', `/api/admin/complaints/${complaintId}`, { json: { status: 'IN_PROGRESS' } });
  const resolved = await admin.req('PATCH', `/api/admin/complaints/${complaintId}`, {
    json: { status: 'RESOLVED', resolutionRemarks: 'Faulty cable replaced. Line working.' },
  });
  assert.equal(resolved.data.complaint.status, 'RESOLVED');
  const history = resolved.data.complaint.history;
  assert.equal(history.length, 4);
  assert.equal(history.at(-1).updatedBy.username, adminUsername);
  assert.equal(history[1].remarks, 'Assigned to S&T lineman');

  const viewerUpdate = await viewer.req('PATCH', `/api/admin/complaints/${complaintId}`, { json: { status: 'CLOSED' } });
  assert.equal(viewerUpdate.status, 403);

  // Citizen view: sees public remarks only
  const pub = client();
  await pub.req('POST', '/api/track/request-otp', { json: { complaintNumber, mobileNumber: MOBILE } });
  const otp = sms.at(-1).message.match(/is (\d{6})/)[1];
  const view = await pub.req('POST', '/api/track/verify', { json: { complaintNumber, mobileNumber: MOBILE, otp } });
  assert.equal(view.data.complaint.status, 'RESOLVED');
  assert.equal(view.data.complaint.latestRemarks, 'Faulty cable replaced. Line working.');
  const json = JSON.stringify(view.data);
  assert.ok(!json.includes('lineman'), 'internal remarks never shown to citizen');
  assert.ok(!json.includes(adminUsername), 'admin identity never shown to citizen');
});

test('landline with complaints cannot be deleted; can be deactivated', async () => {
  const del = await admin.req('DELETE', `/api/admin/landlines/${landlineId}`);
  assert.equal(del.status, 409);
  const off = await admin.req('PATCH', `/api/admin/landlines/${landlineId}/status`, { json: { operationalStatus: 'INACTIVE' } });
  assert.equal(off.data.landline.operationalStatus, 'INACTIVE');
});

test('bulk CSV import validates rows, skips duplicates, reports errors', async () => {
  const csv = [
    'landline_number,department,office_name,railway_division,location,section,operational_status',
    `0998${suffix}1,Commercial,Import Office A,Test Division,Loc A,,ACTIVE`,
    `0998${suffix}2,Commercial,Import Office B,Test Division,Loc B,Sec 2,inactive`,
    `0998${suffix}1,Commercial,Dup In File,Test Division,Loc A,,ACTIVE`,
    `abc,Commercial,Bad Number,Test Division,Loc,,ACTIVE`,
    `${LANDLINE},Commercial,Already Exists,Test Division,Loc,,ACTIVE`,
  ].join('\n');
  const form = new FormData();
  form.set('file', new Blob([csv], { type: 'text/csv' }), 'import.csv');
  const r = await admin.req('POST', '/api/admin/landlines/import?mode=skip', { form });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.created, 2);
  assert.equal(r.data.skipped, 1);
  assert.equal(r.data.failed, 2);
});

test('public stats expose aggregate numbers only', async () => {
  const pub = client();
  const r = await pub.req('GET', '/api/stats');
  assert.equal(r.status, 200);
  for (const k of ['landlines', 'activeLandlines', 'divisions', 'departments', 'complaintsRegistered', 'complaintsResolved']) {
    assert.equal(typeof r.data[k], 'number', k);
  }
  assert.ok(r.data.complaintsRegistered >= 1);
  assert.ok(!JSON.stringify(r.data).includes(MOBILE));
});

test('CSV exports: admin-only, filtered, mobile masked for viewer, formula-safe', async () => {
  const pub = client();
  assert.equal((await pub.req('GET', '/api/admin/landlines/export')).status, 401);

  const lines = await admin.req('GET', `/api/admin/landlines/export?q=${LANDLINE}`);
  assert.equal(lines.status, 200);
  assert.match(lines.headers.get('content-type'), /text\/csv/);
  assert.ok(lines.data.includes('landline_number,department'));
  assert.ok(lines.data.includes(LANDLINE));

  const adminCsv = await admin.req('GET', `/api/admin/complaints/export?q=${complaintNumber}`);
  assert.ok(adminCsv.data.includes(complaintNumber));
  assert.ok(adminCsv.data.includes(MOBILE), 'admin export has full mobile');

  const viewerCsv = await viewer.req('GET', `/api/admin/complaints/export?q=${complaintNumber}`);
  assert.equal(viewerCsv.status, 200);
  assert.ok(!viewerCsv.data.includes(MOBILE), 'viewer export masks mobile');

  const { toCsv } = require('../../src/services/exportService');
  assert.ok(toCsv([{ v: '=HYPERLINK("x")' }], [{ header: 'v', get: (r) => r.v }]).includes(`"'=HYPERLINK(""x"")"`));
});

test('audit logs are restricted to SUPER_ADMIN', async () => {
  const r = await admin.req('GET', '/api/admin/audit-logs');
  assert.equal(r.status, 403);
  const count = await prisma.auditLog.count({ where: { adminId: created.adminIds[0] } });
  assert.ok(count >= 5, 'admin actions were audited');
});

test('logout invalidates the session', async () => {
  const token = admin.jar.get('rly_admin');
  const r = await admin.req('POST', '/api/auth/logout');
  assert.equal(r.status, 200);
  const replay = await fetch(`${base}/api/admin/dashboard`, { headers: { Cookie: `rly_admin=${token}` } });
  assert.equal(replay.status, 401, 'old token no longer accepted');
});
