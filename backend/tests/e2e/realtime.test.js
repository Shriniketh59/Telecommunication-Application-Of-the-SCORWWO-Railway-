/**
 * Real-time features: outage board, duplicate pre-check, live admin event stream,
 * and SMS to the citizen when the status changes.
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
const PREFIX = `0955${suffix.slice(0, 3)}`;
const LANDLINE = `${PREFIX}${suffix.slice(3)}`; // starts with PREFIX
const MOBILE = '9012345678';
const pw = `Live${crypto.randomBytes(5).toString('hex')}A1`;
const ids = { admin: null, staff: null, landline: null, outages: [] };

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
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
      return { status: res.status, data };
    },
  };
}

/** Opens the SSE stream and collects events until closed. */
function openStream(c) {
  const events = [];
  const ctrl = new AbortController();
  const ready = (async () => {
    const res = await fetch(`${base}/api/admin/events`, {
      headers: { Cookie: [...c.jar].map(([k, v]) => `${k}=${v}`).join('; ') },
      signal: ctrl.signal,
    });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/event-stream/);
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    (async () => {
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf('\n\n')) >= 0) {
            const chunk = buf.slice(0, i);
            buf = buf.slice(i + 2);
            const type = /^event: (.+)$/m.exec(chunk)?.[1];
            const data = /^data: (.+)$/m.exec(chunk)?.[1];
            if (type && data) events.push({ type, data: JSON.parse(data) });
          }
        }
      } catch {
        /* aborted */
      }
    })();
  })();
  return { events, ready, close: () => ctrl.abort() };
}

const waitFor = async (fn, ms = 3000) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    const v = fn();
    if (v) return v;
    await new Promise((r) => setTimeout(r, 50));
  }
  return null;
};

const adminC = client();
const staffC = client();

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
  ids.admin = (await prisma.admin.create({ data: { username: `rt_admin_${suffix}`, email: `rt_admin_${suffix}@test.local`, passwordHash, role: 'ADMIN' } })).id;
  ids.staff = (await prisma.admin.create({ data: { username: `rt_staff_${suffix}`, email: `rt_staff_${suffix}@test.local`, passwordHash, role: 'STAFF' } })).id;
  ids.landline = (
    await prisma.landline.create({
      data: { landlineNumber: LANDLINE, department: 'RT Dept', officeName: 'RT Office', railwayDivision: 'RT Division', location: 'RT Location' },
    })
  ).id;
  api = createApp().listen(0, '127.0.0.1');
  await new Promise((r) => api.once('listening', r));
  base = `http://127.0.0.1:${api.address().port}`;
  for (const [c, u] of [
    [adminC, `rt_admin_${suffix}`],
    [staffC, `rt_staff_${suffix}`],
  ]) {
    const r = await c.req('POST', '/api/auth/login', { json: { identifier: u, password: pw } });
    assert.equal(r.status, 200);
  }
});

after(async () => {
  if (prisma) {
    await prisma.outage.deleteMany({ where: { id: { in: ids.outages } } });
    await prisma.complaint.deleteMany({ where: { landlineId: ids.landline } });
    await prisma.landline.deleteMany({ where: { id: ids.landline } });
    await prisma.auditLog.deleteMany({ where: { adminId: { in: [ids.admin, ids.staff] } } });
    await prisma.admin.deleteMany({ where: { id: { in: [ids.admin, ids.staff] } } });
    await prisma.$disconnect();
  }
  api?.close();
  smsServer.close();
});

test('pre-check: unknown line, then a known line with nothing open', async () => {
  const pub = client();
  const none = await pub.req('GET', '/api/complaints/check?landline=01999999999');
  assert.equal(none.status, 200);
  assert.equal(none.data.found, false);
  const r = await pub.req('GET', `/api/complaints/check?landline=${LANDLINE}`);
  assert.equal(r.data.found, true);
  assert.equal(r.data.openReports, 0);
  assert.deepEqual(r.data.outages, []);
  assert.equal((await pub.req('GET', '/api/complaints/check?landline=abc')).status, 400);
});

test('live stream: admin hears new complaints and status changes instantly', async () => {
  const stream = openStream(adminC);
  await stream.ready;
  await new Promise((r) => setTimeout(r, 100));

  const pub = client();
  const c = await pub.req('POST', '/api/complaints', {
    json: { landlineNumber: LANDLINE, mobileNumber: MOBILE, complaintCategory: 'INCOMING_NOT_WORKING', description: 'Incoming calls fail since the morning.' },
  });
  assert.equal(c.status, 201);
  const created = await waitFor(() => stream.events.find((e) => e.type === 'complaint.created' && e.data.complaintNumber === c.data.complaint.complaintNumber));
  assert.ok(created, 'complaint.created event received');
  assert.ok(!JSON.stringify(created).includes(MOBILE), 'no personal data in events');

  const id = created.data.id;
  await adminC.req('PATCH', `/api/admin/complaints/${id}`, { json: { status: 'UNDER_REVIEW', resolutionRemarks: 'Our lineman is checking.' } });
  assert.ok(await waitFor(() => stream.events.find((e) => e.type === 'complaint.updated' && e.data.status === 'UNDER_REVIEW')));
  stream.close();

  // Citizen got an SMS about the status change
  const msg = await waitFor(() => sms.find((m) => m.message.includes(c.data.complaint.complaintNumber) && m.message.includes('Under Review')));
  assert.ok(msg, 'status SMS sent');
  assert.equal(msg.to, `+91${MOBILE}`);

  // Remarks without a status change do not send another SMS
  const before = sms.length;
  await adminC.req('PATCH', `/api/admin/complaints/${id}`, { json: { internalRemarks: 'Cable checked' } });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(sms.length, before);
});

test('pre-check reports an existing open complaint without exposing its ID', async () => {
  const pub = client();
  const r = await pub.req('GET', `/api/complaints/check?landline=${LANDLINE}`);
  assert.equal(r.data.openReports, 1);
  assert.equal(r.data.latest.status, 'UNDER_REVIEW');
  assert.ok(!JSON.stringify(r.data).includes('RLY-CMP'), 'complaint IDs never leak');

  const list = await adminC.req('GET', `/api/admin/complaints?q=${LANDLINE}`);
  assert.equal(list.data.items[0].openReportsForLine, 1);
});

test('outages: staff cannot post; admin posts by prefix; public and pre-check see it; resolve clears it', async () => {
  assert.equal((await staffC.req('POST', '/api/admin/outages', { json: { title: 'Nope' } })).status, 403);
  assert.equal((await adminC.req('POST', '/api/admin/outages', { json: { title: 'Bad prefix', numberPrefixes: 'abc' } })).status, 400);

  const stream = openStream(staffC);
  await stream.ready;
  await new Promise((r) => setTimeout(r, 100));

  const o = await adminC.req('POST', '/api/admin/outages', {
    json: { title: `Cable cut ${suffix}`, details: 'Fibre cut near the yard', numberPrefixes: `${PREFIX}, 0999`, expectedRestoreAt: new Date(Date.now() + 4 * 3600e3).toISOString() },
  });
  assert.equal(o.status, 201, JSON.stringify(o.data));
  ids.outages.push(o.data.outage.id);
  assert.deepEqual(o.data.outage.numberPrefixes, [PREFIX, '0999']);
  assert.ok(await waitFor(() => stream.events.find((e) => e.type === 'outage.changed')), 'staff hear outage events');
  stream.close();

  const pub = client();
  const live = await pub.req('GET', '/api/outages');
  assert.ok(live.data.items.some((x) => x.title === `Cable cut ${suffix}`));
  const check = await pub.req('GET', `/api/complaints/check?landline=${LANDLINE}`);
  assert.equal(check.data.outages.length, 1);

  const admin = await adminC.req('GET', '/api/admin/outages');
  assert.equal(admin.data.items.find((x) => x.id === o.data.outage.id).openComplaints, 1);

  const resolved = await adminC.req('PATCH', `/api/admin/outages/${o.data.outage.id}`, { json: { status: 'RESOLVED' } });
  assert.equal(resolved.data.outage.status, 'RESOLVED');
  assert.ok(resolved.data.outage.resolvedAt);
  assert.ok(!(await pub.req('GET', '/api/outages')).data.items.some((x) => x.id === o.data.outage.id));
});

test('division-wide outage matches lines in that division only', async () => {
  const o = await adminC.req('POST', '/api/admin/outages', { json: { title: `Exchange fault ${suffix}`, railwayDivision: 'RT Division' } });
  ids.outages.push(o.data.outage.id);
  const pub = client();
  assert.equal((await pub.req('GET', `/api/complaints/check?landline=${LANDLINE}`)).data.outages.length, 1);
  assert.equal((await pub.req('GET', '/api/complaints/check?landline=04425361234')).data.outages.length, 0);
  await adminC.req('PATCH', `/api/admin/outages/${o.data.outage.id}`, { json: { status: 'RESOLVED' } });
});
