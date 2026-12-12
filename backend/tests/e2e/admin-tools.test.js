/**
 * Admin tools: bulk actions, reply templates, team workload, landline history,
 * sign-in history and quick search.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

let api;
let base;
let prisma;
const suffix = String(Date.now()).slice(-7);
const LANDLINE = `0944${suffix}`;
const pw = `Tool${crypto.randomBytes(5).toString('hex')}A1`;
const ids = { admin: null, staff: null, viewer: null, landline: null, complaints: [], templates: [] };

function client() {
  const jar = new Map();
  return {
    jar,
    async req(method, path, { json } = {}) {
      const h = {};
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
        if (v) jar.set(k, v);
      }
      const t = await res.text();
      let data;
      try {
        data = JSON.parse(t);
      } catch {
        data = t;
      }
      return { status: res.status, data };
    },
  };
}

const adminC = client();
const staffC = client();
const viewerC = client();

before(async () => {
  process.env.NODE_ENV = 'test';
  process.env.OTP_DELIVERY = 'console';
  process.env.ADMIN_NOTIFY_WEBHOOK_URL = '';
  prisma = require('../../src/config/prisma');
  const { hashPassword } = require('../../src/services/authService');
  const { encrypt, hmac } = require('../../src/utils/crypto');
  const { createApp } = require('../../src/app');
  const passwordHash = await hashPassword(pw);
  for (const role of ['ADMIN', 'STAFF', 'VIEWER']) {
    const a = await prisma.admin.create({ data: { username: `t_${role.toLowerCase()}_${suffix}`, email: `t_${role.toLowerCase()}_${suffix}@test.local`, passwordHash, role } });
    ids[role.toLowerCase()] = a.id;
  }
  const l = await prisma.landline.create({
    data: { landlineNumber: LANDLINE, department: 'Tools Dept', officeName: `Tools Office ${suffix}`, railwayDivision: 'Tools Division', location: 'Tools Location' },
  });
  ids.landline = l.id;
  for (let i = 0; i < 3; i += 1) {
    const c = await prisma.complaint.create({
      data: {
        complaintNumber: `RLY-CMP-2099-${suffix.slice(-4)}${i}`,
        landlineId: l.id,
        mobileNumber: encrypt('9000000000'),
        mobileNumberHash: hmac('mobile:9000000000'),
        mobileLast4: '0000',
        complaintCategory: 'OTHER',
        description: 'Bulk test complaint number ' + i,
        dueAt: new Date(Date.now() - 3600e3),
      },
    });
    ids.complaints.push(c.id);
  }
  api = createApp().listen(0, '127.0.0.1');
  await new Promise((r) => api.once('listening', r));
  base = `http://127.0.0.1:${api.address().port}`;
  for (const [c, role] of [
    [adminC, 'admin'],
    [staffC, 'staff'],
    [viewerC, 'viewer'],
  ]) {
    const r = await c.req('POST', '/api/auth/login', { json: { identifier: `t_${role}_${suffix}`, password: pw } });
    assert.equal(r.status, 200);
  }
});

after(async () => {
  if (prisma) {
    await prisma.replyTemplate.deleteMany({ where: { id: { in: ids.templates } } });
    await prisma.complaint.deleteMany({ where: { landlineId: ids.landline } });
    await prisma.auditLog.deleteMany({ where: { OR: [{ adminId: { in: [ids.admin, ids.staff, ids.viewer] } }, { entityId: ids.landline }] } });
    await prisma.landline.deleteMany({ where: { id: ids.landline } });
    await prisma.admin.deleteMany({ where: { id: { in: [ids.admin, ids.staff, ids.viewer] } } });
    await prisma.$disconnect();
  }
  api?.close();
});

test('bulk: assign 3 complaints at once; staff and viewer cannot bulk update', async () => {
  assert.equal((await staffC.req('POST', '/api/admin/complaints/bulk', { json: { ids: ids.complaints, status: 'UNDER_REVIEW' } })).status, 403);
  assert.equal((await viewerC.req('POST', '/api/admin/complaints/bulk', { json: { ids: ids.complaints, status: 'UNDER_REVIEW' } })).status, 403);
  assert.equal((await adminC.req('POST', '/api/admin/complaints/bulk', { json: { ids: ids.complaints } })).status, 400, 'needs a change');

  const r = await adminC.req('POST', '/api/admin/complaints/bulk', { json: { ids: ids.complaints, assignedToId: ids.staff } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.updated, 3);
  const rows = await prisma.complaint.findMany({ where: { id: { in: ids.complaints } } });
  assert.ok(rows.every((c) => c.assignedToId === ids.staff));
});

test('bulk: invalid transitions fail per complaint, the rest succeed', async () => {
  await prisma.complaint.update({ where: { id: ids.complaints[0] }, data: { status: 'CLOSED' } });
  const r = await adminC.req('POST', '/api/admin/complaints/bulk', {
    json: { ids: ids.complaints, status: 'IN_PROGRESS', resolutionRemarks: 'Team on the way.' },
  });
  assert.equal(r.data.updated, 2);
  assert.equal(r.data.failed, 1);
  assert.match(r.data.results.find((x) => !x.ok).error, /Cannot change status/);
  const history = await prisma.complaintHistory.count({ where: { complaintId: ids.complaints[1], newStatus: 'IN_PROGRESS' } });
  assert.equal(history, 1, 'each complaint gets its own history row');
});

test('reply templates: everyone can read, admins manage, viewer cannot', async () => {
  const list = await staffC.req('GET', '/api/admin/reply-templates');
  assert.equal(list.status, 200);
  assert.ok(list.data.items.length >= 5, 'starter replies are present');
  assert.equal((await viewerC.req('POST', '/api/admin/reply-templates', { json: { title: 'No', body: 'Not allowed' } })).status, 403);
  const t = await adminC.req('POST', '/api/admin/reply-templates', { json: { title: `Test ${suffix}`, body: 'Line restored after checks.' } });
  assert.equal(t.status, 201);
  ids.templates.push(t.data.template.id);
  const u = await adminC.req('PUT', `/api/admin/reply-templates/${t.data.template.id}`, { json: { body: 'Line restored after full checks.' } });
  assert.equal(u.data.template.body, 'Line restored after full checks.');
  assert.equal((await adminC.req('DELETE', `/api/admin/reply-templates/${t.data.template.id}`)).status, 200);
});

test('workload: open and overdue counts per person', async () => {
  assert.equal((await staffC.req('GET', '/api/admin/workload')).status, 403);
  const r = await adminC.req('GET', '/api/admin/workload');
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const staff = r.data.items.find((x) => x.id === ids.staff);
  assert.equal(staff.open, 2);
  assert.equal(staff.overdue, 2);
  assert.equal(typeof r.data.unassigned, 'number');
});

test('landline history shows who changed what', async () => {
  await adminC.req('PUT', `/api/admin/landlines/${ids.landline}`, { json: { location: 'New Tools Location' } });
  const r = await viewerC.req('GET', `/api/admin/landlines/${ids.landline}/history`);
  assert.equal(r.status, 200);
  const change = r.data.items.find((x) => x.action === 'LANDLINE_UPDATED');
  assert.ok(change);
  assert.equal(change.admin.username, `t_admin_${suffix}`);
  assert.equal(change.details.changes.location.to, 'New Tools Location');
});

test('my sign-in history lists only my own sign-ins', async () => {
  const r = await adminC.req('GET', '/api/auth/activity');
  assert.equal(r.status, 200);
  assert.ok(r.data.items.some((x) => x.action === 'AUTH_LOGIN'));
  assert.ok(r.data.items.every((x) => x.action.startsWith('AUTH_')));
});

test('quick search finds complaints and landlines; staff only see their own complaints', async () => {
  const r = await adminC.req('GET', `/api/admin/quick-search?q=${LANDLINE.slice(0, 8)}`);
  assert.equal(r.status, 200);
  assert.ok(r.data.landlines.some((l) => l.landlineNumber === LANDLINE));
  assert.ok(r.data.complaints.length >= 3);
  const byName = await adminC.req('GET', `/api/admin/quick-search?q=Tools%20Office%20${suffix}`);
  assert.ok(byName.data.landlines.some((l) => l.id === ids.landline));

  await prisma.complaint.update({ where: { id: ids.complaints[2] }, data: { assignedToId: ids.admin } });
  const staff = await staffC.req('GET', `/api/admin/quick-search?q=${LANDLINE}`);
  assert.ok(!staff.data.complaints.some((c) => c.id === ids.complaints[2]), 'staff cannot find others’ complaints');
  assert.equal((await adminC.req('GET', '/api/admin/quick-search?q=a')).status, 400);
});

test('CRM dashboard: trends, at-risk queue, my queue and activity feed', async () => {
  const r = await adminC.req('GET', '/api/admin/dashboard');
  assert.equal(r.status, 200);
  for (const k of ['newThisWeek', 'newLastWeek', 'resolvedThisWeek', 'resolvedLastWeek']) assert.equal(typeof r.data.trends[k], 'number');
  assert.ok(Array.isArray(r.data.atRisk) && Array.isArray(r.data.myQueue) && Array.isArray(r.data.activity));
  assert.ok(r.data.atRisk.some((c) => ids.complaints.includes(c.id) && c.overdue), 'overdue items are in the at-risk queue');
  const staff = await staffC.req('GET', '/api/admin/dashboard');
  assert.ok(staff.data.atRisk.every((c) => ids.complaints.includes(c.id)), 'staff at-risk limited to own');
});

test('Office 360: landline overview with stats and complaint history', async () => {
  const r = await viewerC.req('GET', `/api/admin/landlines/${ids.landline}/overview`);
  assert.equal(r.status, 200);
  assert.equal(r.data.landline.landlineNumber, LANDLINE);
  assert.equal(r.data.stats.total, 3);
  assert.ok(r.data.complaints[0].statusLabel);
  assert.ok(Array.isArray(r.data.outages));
});
