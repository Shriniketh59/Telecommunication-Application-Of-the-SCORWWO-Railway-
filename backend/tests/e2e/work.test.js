/**
 * Chat, auto-assignment, field staff quick actions, repeat faults, data quality.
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
const suffix = String(Date.now()).slice(-7);
const DIV = `Work Division ${suffix}`;
const LANDLINE = `0933${suffix}`;
const MOBILE = '9123123123';
const pw = `Work${crypto.randomBytes(5).toString('hex')}A1`;
const ids = { super: null, staff1: null, staff2: null, landline: null };

function client() {
  const jar = new Map();
  return {
    jar,
    async req(method, path, { json, form } = {}) {
      const h = {};
      if (jar.size) h.Cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
      if (jar.has('rly_csrf') && method !== 'GET') h['X-CSRF-Token'] = jar.get('rly_csrf');
      let body;
      if (json !== undefined) {
        h['Content-Type'] = 'application/json';
        body = JSON.stringify(json);
      } else if (form) body = form;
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
      return { status: res.status, data, headers: res.headers };
    },
  };
}

const superC = client();
const staff1C = client();
const staff2C = client();
const citizen = client();
let complaintId;
let complaintNumber;

const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4b00000000049454e44ae426082', 'hex');

before(async () => {
  await new Promise((r) => smsServer.listen(0, '127.0.0.1', r));
  process.env.NODE_ENV = 'test';
  process.env.OTP_DELIVERY = 'webhook';
  process.env.SMS_WEBHOOK_URL = `http://127.0.0.1:${smsServer.address().port}/sms`;
  process.env.ADMIN_NOTIFY_WEBHOOK_URL = '';
  prisma = require('../../src/config/prisma');
  const { hashPassword } = require('../../src/services/authService');
  const { createApp } = require('../../src/app');
  const passwordHash = await hashPassword(pw);
  ids.super = (await prisma.admin.create({ data: { username: `w_super_${suffix}`, email: `w_super_${suffix}@test.local`, passwordHash, role: 'SUPER_ADMIN' } })).id;
  ids.staff1 = (await prisma.admin.create({ data: { username: `w_staff1_${suffix}`, email: `w_staff1_${suffix}@test.local`, passwordHash, role: 'STAFF' } })).id;
  ids.staff2 = (await prisma.admin.create({ data: { username: `w_staff2_${suffix}`, email: `w_staff2_${suffix}@test.local`, passwordHash, role: 'STAFF' } })).id;
  ids.landline = (
    await prisma.landline.create({ data: { landlineNumber: LANDLINE, department: 'Work Dept', officeName: 'Work Office', railwayDivision: DIV, location: 'Work Location' } })
  ).id;
  api = createApp().listen(0, '127.0.0.1');
  await new Promise((r) => api.once('listening', r));
  base = `http://127.0.0.1:${api.address().port}`;
  for (const [c, u] of [
    [superC, `w_super_${suffix}`],
    [staff1C, `w_staff1_${suffix}`],
    [staff2C, `w_staff2_${suffix}`],
  ]) {
    const r = await c.req('POST', '/api/auth/login', { json: { identifier: u, password: pw } });
    assert.equal(r.status, 200);
  }
});

after(async () => {
  if (prisma) {
    await prisma.complaint.deleteMany({ where: { landlineId: ids.landline } });
    await prisma.landline.deleteMany({ where: { id: ids.landline } });
    const all = [ids.super, ids.staff1, ids.staff2];
    await prisma.auditLog.deleteMany({ where: { adminId: { in: all } } });
    await prisma.admin.deleteMany({ where: { id: { in: all } } });
    await prisma.$disconnect();
  }
  api?.close();
  smsServer.close();
});

test('staff division is set by super admin; data quality reports gaps', async () => {
  const dq0 = await superC.req('GET', '/api/admin/data-quality');
  assert.equal(dq0.status, 200);
  assert.ok(dq0.data.staffWithoutDivision.some((s) => s.id === ids.staff1));
  assert.ok(dq0.data.divisionsWithoutStaff.includes(DIV));
  assert.ok(dq0.data.missingLocation.items.some((l) => l.id === ids.landline) || dq0.data.missingLocation.count > 0);

  for (const id of [ids.staff1, ids.staff2]) {
    const r = await superC.req('PATCH', `/api/admin/users/${id}`, { json: { homeDivision: DIV } });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.admin.homeDivision, DIV);
  }
  assert.equal((await staff1C.req('GET', '/api/auth/me')).status, 200, 'division change keeps the staff signed in');
  const dq = await superC.req('GET', '/api/admin/data-quality');
  assert.ok(!dq.data.divisionsWithoutStaff.includes(DIV));
  assert.equal((await staff1C.req('GET', '/api/admin/data-quality')).status, 403);
});

test('auto-assign: new complaints go to the division staff with the fewest open jobs', async () => {
  const assigned = [];
  for (let i = 0; i < 2; i += 1) {
    const r = await citizen.req('POST', '/api/complaints', {
      json: { landlineNumber: LANDLINE, mobileNumber: MOBILE, complaintCategory: 'LANDLINE_NOT_WORKING', description: `Dead line, report number ${i + 1}.` },
    });
    assert.equal(r.status, 201);
    const c = await prisma.complaint.findUnique({ where: { complaintNumber: r.data.complaint.complaintNumber } });
    assigned.push(c.assignedToId);
    if (i === 0) {
      complaintId = c.id;
      complaintNumber = c.complaintNumber;
    }
  }
  assert.deepEqual(new Set(assigned), new Set([ids.staff1, ids.staff2]), 'load is spread across both staff');
  const hist = await prisma.complaintHistory.findFirst({ where: { complaintId, remarks: { startsWith: 'Auto-assigned' } } });
  assert.ok(hist);
});

test('track: landline and mobile number open the complaint without an OTP', async () => {
  const visitor = client();
  const track = (json) => visitor.req('POST', '/api/track', { json });
  const r = await track({ landlineNumber: LANDLINE, mobileNumber: MOBILE });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.complaints.length, 2);
  assert.equal(r.data.complaint.complaintNumber, r.data.complaints[0].complaintNumber, 'newest first');
  assert.ok(!JSON.stringify(r.data).includes(MOBILE));

  const older = await track({ landlineNumber: LANDLINE, mobileNumber: MOBILE, complaintNumber });
  assert.equal(older.data.complaint.complaintNumber, complaintNumber);
  assert.equal((await visitor.req('GET', '/api/track/complaint')).data.complaint.complaintNumber, complaintNumber);

  const wrongMobile = await track({ landlineNumber: LANDLINE, mobileNumber: '9000000001' });
  const wrongLine = await track({ landlineNumber: '0999999999', mobileNumber: MOBILE });
  assert.equal(wrongMobile.status, 404);
  assert.deepEqual(wrongMobile.data, wrongLine.data);
  assert.equal((await track({ landlineNumber: LANDLINE, mobileNumber: '9000000001', complaintNumber })).status, 404);
});

test('chat: citizen and staff talk; internal notes stay hidden; staff reply sends SMS', async () => {
  // citizen verifies with OTP
  await citizen.req('POST', '/api/track/request-otp', { json: { complaintNumber, mobileNumber: MOBILE } });
  const otp = sms.at(-1).message.match(/is (\d{6})/)[1];
  assert.equal((await citizen.req('POST', '/api/track/verify', { json: { complaintNumber, mobileNumber: MOBILE, otp } })).status, 200);

  const form = new FormData();
  form.set('body', 'The line also crackles before it drops.');
  form.set('attachment', new Blob([png], { type: 'image/png' }), 'photo.png');
  const m1 = await citizen.req('POST', '/api/track/messages', { form });
  assert.equal(m1.status, 201, JSON.stringify(m1.data));
  assert.equal(m1.data.message.from, 'you');

  const owner = (await prisma.complaint.findUnique({ where: { id: complaintId } })).assignedToId;
  const ownerC = owner === ids.staff1 ? staff1C : staff2C;
  const otherC = owner === ids.staff1 ? staff2C : staff1C;
  assert.equal((await otherC.req('GET', `/api/admin/complaints/${complaintId}/messages`)).status, 404, 'other staff cannot read');

  const list = await ownerC.req('GET', `/api/admin/complaints/${complaintId}/messages`);
  assert.equal(list.data.items.length, 1);
  assert.equal(list.data.items[0].sender, 'CITIZEN');
  const att = await ownerC.req('GET', `/api/admin/complaints/${complaintId}/messages/${list.data.items[0].id}/attachment`);
  assert.equal(att.status, 200);

  const before = sms.length;
  await ownerC.req('POST', `/api/admin/complaints/${complaintId}/messages`, { json: { body: 'Team will check the junction box today.' } });
  await ownerC.req('POST', `/api/admin/complaints/${complaintId}/messages`, { json: { body: 'Suspect water in the box.', internal: true } });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(sms.length, before + 1, 'only the public reply sends an SMS');
  assert.match(sms.at(-1).message, /New reply from Railway/);

  const seen = await citizen.req('GET', '/api/track/messages');
  assert.equal(seen.data.items.length, 2);
  assert.ok(!JSON.stringify(seen.data).includes('Suspect water'), 'internal note hidden from citizen');
  assert.ok(!JSON.stringify(seen.data).includes(`w_staff`), 'staff names hidden from citizen');
  assert.equal((await client().req('GET', '/api/track/messages')).status, 401);
});

test('field actions: on the way → reached → fixed with photo', async () => {
  const owner = (await prisma.complaint.findUnique({ where: { id: complaintId } })).assignedToId;
  const ownerC = owner === ids.staff1 ? staff1C : staff2C;
  const otherC = owner === ids.staff1 ? staff2C : staff1C;

  const jobs = await ownerC.req('GET', '/api/admin/my-jobs');
  assert.ok(jobs.data.items.some((j) => j.id === complaintId));
  assert.equal((await otherC.req('POST', `/api/admin/complaints/${complaintId}/field`, { json: { step: 'EN_ROUTE' } })).status, 403);

  const r1 = await ownerC.req('POST', `/api/admin/complaints/${complaintId}/field`, { json: { step: 'EN_ROUTE' } });
  assert.equal(r1.status, 200, JSON.stringify(r1.data));
  assert.equal(r1.data.complaint.status, 'IN_PROGRESS');
  assert.equal(r1.data.complaint.fieldStatus, 'EN_ROUTE');
  const r2 = await ownerC.req('POST', `/api/admin/complaints/${complaintId}/field`, { json: { step: 'ON_SITE' } });
  assert.equal(r2.data.complaint.fieldStatus, 'ON_SITE');

  assert.equal((await ownerC.req('POST', `/api/admin/complaints/${complaintId}/field`, { json: { step: 'FIXED' } })).status, 400, 'needs photo or note');
  const form = new FormData();
  form.set('step', 'FIXED');
  form.set('note', 'Replaced wet junction box; line tested.');
  form.set('photo', new Blob([png], { type: 'image/png' }), 'fixed.png');
  const r3 = await ownerC.req('POST', `/api/admin/complaints/${complaintId}/field`, { form });
  assert.equal(r3.status, 200, JSON.stringify(r3.data));
  assert.equal(r3.data.complaint.status, 'RESOLVED');
  const notes = await prisma.complaintMessage.findMany({ where: { complaintId, internal: true, attachmentPath: { not: null } } });
  assert.equal(notes.length, 1, 'repair photo kept as internal note');

  const t = await citizen.req('GET', '/api/track/complaint');
  assert.equal(t.data.complaint.status, 'RESOLVED');
  assert.equal(t.data.complaint.latestRemarks, 'Replaced wet junction box; line tested.');
});

test('repeat faults: lines with 3+ complaints in 30 days', async () => {
  await citizen.req('POST', '/api/complaints', {
    json: { landlineNumber: LANDLINE, mobileNumber: MOBILE, complaintCategory: 'FREQUENT_DISCONNECTION', description: 'Keeps dropping again today.' },
  });
  const r = await superC.req('GET', '/api/admin/repeat-faults?days=30&min=3');
  assert.equal(r.status, 200);
  const row = r.data.items.find((x) => x.landlineNumber === LANDLINE);
  assert.ok(row, 'chronic line listed');
  assert.equal(row.complaints, 3);
  const dash = await superC.req('GET', '/api/admin/dashboard');
  assert.ok(dash.data.chronicLines >= 1);
});

test('complaint PDF: citizen needs the tracking session, staff need the job', async () => {
  const visitor = client();
  assert.equal((await visitor.req('GET', '/api/track/complaint/pdf')).status, 401);
  await visitor.req('POST', '/api/track', { json: { landlineNumber: LANDLINE, mobileNumber: MOBILE, complaintNumber } });
  const isPdf = (r) => {
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), 'application/pdf');
    assert.ok(String(r.data).startsWith('%PDF-'));
  };
  isPdf(await visitor.req('GET', '/api/track/complaint/pdf'));
  const c = await prisma.complaint.findUnique({ where: { id: complaintId } });
  const [ownerC, otherC] = c.assignedToId === ids.staff1 ? [staff1C, staff2C] : [staff2C, staff1C];
  isPdf(await ownerC.req('GET', `/api/admin/complaints/${complaintId}/pdf`));
  assert.equal((await otherC.req('GET', `/api/admin/complaints/${complaintId}/pdf`)).status, 404);
});

test('field staff cannot reach complaints that are not theirs', async () => {
  const c = await prisma.complaint.findUnique({ where: { id: complaintId } });
  const otherC = c.assignedToId === ids.staff1 ? staff2C : staff1C;
  await prisma.complaint.update({ where: { id: complaintId }, data: { attachmentPath: 'x.png', attachmentName: 'x.png', attachmentMime: 'image/png' } });

  const att = await otherC.req('GET', `/api/admin/complaints/${complaintId}/attachment`);
  assert.equal(att.status, 404);
  assert.equal(att.data.error, 'No attachment for this complaint');

  const free = await otherC.req('GET', '/api/admin/complaints?assigned=unassigned&pageSize=100');
  const otherId = otherC === staff1C ? ids.staff1 : ids.staff2;
  assert.ok(free.data.items.every((x) => x.assignedTo?.id === otherId), 'the unassigned filter does not widen the scope');

  const notes = await otherC.req('GET', '/api/admin/notifications');
  assert.ok(notes.data.items.every((x) => x.complaint?.id !== complaintId));
  await otherC.req('POST', '/api/admin/notifications/read-all');
  assert.ok((await prisma.adminNotification.count({ where: { complaintId, isRead: false } })) > 0, "marking read leaves other people's notices alone");
});

test('a photo that is not really an image changes nothing', async () => {
  const job = await prisma.complaint.findFirst({ where: { landlineId: ids.landline, status: 'SUBMITTED' } });
  const ownerC = job.assignedToId === ids.staff1 ? staff1C : staff2C;
  const form = new FormData();
  form.set('step', 'FIXED');
  form.set('photo', new Blob(['not an image'], { type: 'image/png' }), 'fake.png');
  assert.equal((await ownerC.req('POST', `/api/admin/complaints/${job.id}/field`, { form })).status, 400);
  assert.equal((await prisma.complaint.findUnique({ where: { id: job.id } })).status, 'SUBMITTED');
});

test('reopening a fixed complaint clears the field step', async () => {
  const r = await superC.req('PATCH', `/api/admin/complaints/${complaintId}`, { json: { status: 'IN_PROGRESS' } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.complaint.fieldStatus, null);
});
