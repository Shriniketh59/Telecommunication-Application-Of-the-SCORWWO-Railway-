/**
 * SAMPLE data for the rest of the admin console (run after load-scor-sample.js):
 * team accounts, complaint assignments, outages, notices, saved replies and
 * notifications. Idempotent. DEVELOPMENT / DEMO only.
 *
 * Sample accounts get random passwords that are never shown and must be changed
 * on first sign-in, so they cannot be used to log in — they only populate lists.
 */
const crypto = require('crypto');
const prisma = require('../src/config/prisma');
const env = require('../src/config/env');
const { hashPassword } = require('../src/services/authService');
const { OPEN_STATUSES } = require('../src/config/constants');
const { generateScorSample } = require('./sample-data/scor');

if (env.isProduction) {
  console.error('Refusing to load sample data in production.');
  process.exit(1);
}

const H = 3600e3;
const D = 24 * H;
const now = Date.now();

const TEAM = [
  ['bza.admin', 'ADMIN', null],
  ['vskp.admin', 'ADMIN', null],
  ['bza.lineman1', 'STAFF', 'Vijayawada'],
  ['bza.lineman2', 'STAFF', 'Vijayawada'],
  ['vskp.lineman1', 'STAFF', 'Visakhapatnam'],
  ['gnt.lineman1', 'STAFF', 'Guntur'],
  ['gtl.lineman1', 'STAFF', 'Guntakal'],
  ['gtl.lineman2', 'STAFF', 'Guntakal'],
  ['drm.viewer', 'VIEWER', null],
];

const OUTAGES = [
  {
    title: 'Cable cut near Vijayawada yard',
    details: 'Underground cable damaged during platform extension work. Lines in the station building and yard are affected.',
    numberPrefixes: ['086621', '086622'],
    startedAt: now - 5 * H,
    expectedRestoreAt: now + 3 * H,
  },
  {
    title: 'Exchange maintenance – Guntakal',
    details: 'Planned upgrade of the railway telephone exchange. Short interruptions possible on all Guntakal lines.',
    railwayDivision: 'Guntakal',
    startedAt: now - 1 * H,
    expectedRestoreAt: now + 5 * H,
  },
  {
    title: 'Rain damage to overhead lines – Rajahmundry',
    details: 'Heavy rain damaged drop wires near the goods shed.',
    numberPrefixes: ['08832'],
    startedAt: now - 20 * H,
    expectedRestoreAt: now - 2 * H,
  },
  { title: 'Fibre cut between Duvvada and Anakapalle', numberPrefixes: ['08924'], startedAt: now - 9 * D, resolvedAt: now - 8 * D },
  { title: 'Power failure at Tenali exchange', numberPrefixes: ['08644'], startedAt: now - 21 * D, resolvedAt: now - 21 * D + 6 * H },
  { title: 'Lightning strike – Kurnool City', numberPrefixes: ['08518'], startedAt: now - 35 * D, resolvedAt: now - 34 * D },
  { title: 'Cable theft near Nellore goods yard', numberPrefixes: ['0861'], startedAt: now - 52 * D, resolvedAt: now - 50 * D },
];

const NOTICES = [
  ['CIRCULAR', 'Report faulty railway landlines online', 'All offices are requested to report landline faults through this portal. Each complaint gets an ID and can be tracked until it is resolved.', '/complaint', true, true, 2],
  ['NOTICE', 'Directory update for Vijayawada Division', 'Updated landline numbers for the Divisional Office and Control have been added. Please check the directory before calling.', '/directory', false, true, 4],
  ['NEWS', 'SCoRWWO donates physiotherapy equipment', 'SCoRWWO Vijayawada handed over physiotherapy equipment to the Divisional Railway Hospital.', null, false, true, 9],
  ['EVENT', "International Women's Day celebrations", 'Programme honouring women employees at the Diesel Loco Shed, Vijayawada. All staff and families are welcome.', null, false, false, 14],
  ['CIRCULAR', 'Telephone exchange maintenance schedule', 'Planned maintenance is carried out on the first Sunday of every month between 06:00 and 08:00.', null, false, true, 20],
  ['NEWS', 'New nearest-office finder on the directory', 'Use "Nearest to me" on the Directory page to find the closest railway office landline.', '/directory', false, false, 25],
  ['NOTICE', 'Track your complaint online', 'Complainants can see progress using the landline number and the registered mobile number.', '/track', false, false, 31],
  ['EVENT', 'Jack & Jill School annual day', 'Annual day of Jack & Jill School, run by SCoRWWO, at the railway institute.', null, false, false, 40],
];
const DRAFTS = [
  ['NOTICE', 'Holiday helpline arrangements (draft)', 'Helpline staffing for the festival week — to be confirmed.'],
  ['CIRCULAR', 'Revised escalation contacts (draft)', 'Updated escalation contacts for the Signal & Telecom branch.'],
];

const MORE_REPLIES = [
  ['Visited – no fault found', 'Our team visited and tested the line; it is working. Please contact us again if the problem returns.'],
  ['Waiting for spare part', 'A replacement part has been requested. We will update you as soon as it is fitted.'],
  ['Line shifted', 'The line has been shifted to the new room as requested and tested.'],
  ['Wrong number reported', 'The number given does not belong to a railway office. Please check the number and register again.'],
  ['Restored after outage', 'The area outage has been repaired and this line is working again.'],
];

async function main() {
  // Team accounts
  const team = [];
  for (const [username, role, homeDivision] of TEAM) {
    let a = await prisma.admin.findUnique({ where: { username } });
    if (!a) {
      a = await prisma.admin.create({
        data: {
          username,
          email: `${username}@sample.scor.local`,
          role,
          mustChangePassword: true,
          passwordHash: await hashPassword(crypto.randomBytes(24).toString('base64url') + 'Aa1'),
          lastLoginAt: new Date(now - Math.floor(Math.random() * 5 * D)),
        },
      });
    }
    if (homeDivision && a.homeDivision !== homeDivision) a = await prisma.admin.update({ where: { id: a.id }, data: { homeDivision } });
    team.push(a);
  }
  console.log(`Team accounts ready: ${team.length}`);

  // Spread sample complaints across staff/admins; make some open ones overdue
  const workers = team.filter((t) => t.role !== 'VIEWER');
  const sample = await prisma.complaint.findMany({
    where: { landline: { landlineNumber: { in: generateScorSample().map((l) => l.landlineNumber) } } },
    orderBy: { createdAt: 'asc' },
    select: { id: true, status: true, createdAt: true, dueAt: true },
  });
  let i = 0;
  for (const c of sample) {
    const data = {};
    if (c.status !== 'SUBMITTED') {
      data.assignedToId = workers[i % workers.length].id;
      data.assignedAt = new Date(c.createdAt.getTime() + 2 * H);
    }
    if (OPEN_STATUSES.includes(c.status) && i % 3 === 0) data.dueAt = new Date(now - (1 + (i % 5)) * H); // overdue
    else if (OPEN_STATUSES.includes(c.status) && i % 3 === 1) data.dueAt = new Date(now + (1 + (i % 3)) * H); // due soon
    if (Object.keys(data).length) await prisma.complaint.update({ where: { id: c.id }, data });
    i += 1;
  }
  console.log(`Complaints spread across ${workers.length} people: ${sample.length}`);

  // Outages
  const author = team[0].id;
  let o = 0;
  for (const x of OUTAGES) {
    if (await prisma.outage.findFirst({ where: { title: x.title } })) continue;
    await prisma.outage.create({
      data: {
        title: x.title,
        details: x.details ?? null,
        numberPrefixes: x.numberPrefixes ?? [],
        railwayDivision: x.railwayDivision ?? null,
        status: x.resolvedAt ? 'RESOLVED' : 'ACTIVE',
        startedAt: new Date(x.startedAt),
        expectedRestoreAt: x.expectedRestoreAt ? new Date(x.expectedRestoreAt) : null,
        resolvedAt: x.resolvedAt ? new Date(x.resolvedAt) : null,
        createdById: author,
      },
    });
    o += 1;
  }
  console.log(`Outages added: ${o}`);

  // Notices
  let n = 0;
  for (const [category, title, body, linkUrl, isPinned, showInTicker, daysAgo] of NOTICES) {
    if (await prisma.notice.findFirst({ where: { title } })) continue;
    const at = new Date(now - daysAgo * D);
    await prisma.notice.create({
      data: { category, title, body, linkUrl, isPinned, showInTicker, status: 'PUBLISHED', publishedAt: at, createdAt: at, createdById: author },
    });
    n += 1;
  }
  for (const [category, title, body] of DRAFTS) {
    if (await prisma.notice.findFirst({ where: { title } })) continue;
    await prisma.notice.create({ data: { category, title, body, status: 'DRAFT', createdById: author } });
    n += 1;
  }
  console.log(`Notices added: ${n}`);

  // Saved replies
  let r = 0;
  for (const [title, body] of MORE_REPLIES) {
    if (await prisma.replyTemplate.findFirst({ where: { title } })) continue;
    await prisma.replyTemplate.create({ data: { title, body, createdById: author } });
    r += 1;
  }
  console.log(`Saved replies added: ${r}`);

  // Notifications for the bell (recent complaints + overdue)
  if ((await prisma.adminNotification.count()) < 5) {
    const recent = await prisma.complaint.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { id: true, complaintNumber: true, landline: { select: { landlineNumber: true } } },
    });
    for (const c of recent) {
      await prisma.adminNotification.create({
        data: { type: 'NEW_COMPLAINT', title: `New complaint ${c.complaintNumber}`, message: `Reported for landline ${c.landline.landlineNumber}.`, complaintId: c.id },
      });
    }
    console.log(`Notifications added: ${recent.length}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
