/**
 * Loads the SAMPLE South Coast Railway directory and sample complaints.
 *   node prisma/load-scor-sample.js
 * - removes the old non-SCoR sample landlines (Chennai, Mumbai, Delhi, ...)
 * - inserts ~265 SCoR sample landlines (made-up numbers, see sample-data/scor.js)
 * - inserts ~80 sample complaints with history, SLA dates and some ratings
 * - writes CSV copies to docs/sample-data/
 * Safe to run again: existing numbers are skipped, complaints only added once.
 * For DEVELOPMENT / DEMO only — never run against production data.
 */
const fs = require('fs');
const path = require('path');
const prisma = require('../src/config/prisma');
const env = require('../src/config/env');
const { encrypt, hmac } = require('../src/utils/crypto');
const { generateScorSample } = require('./sample-data/scor');
const { SLA_HOURS, COMPLAINT_CATEGORIES, COMPLAINT_STATUSES } = require('../src/config/constants');
const { toCsv } = require('../src/services/exportService');

if (env.isProduction) {
  console.error('Refusing to load sample data in production.');
  process.exit(1);
}

const OLD_SAMPLE = ['04425361234', '04425361235', '04425361290', '04428190011', '02223001100', '02223001101', '01123345678', '01123345679', '08022876543', '03322201234'];

const DESCRIPTIONS = {
  LANDLINE_NOT_WORKING: ['No dial tone since morning.', 'Phone is completely dead after the rain last night.', 'Line went dead during the shift change.', 'No tone, instrument display is blank.'],
  INCOMING_NOT_WORKING: ['Outside calls are not reaching this number.', 'Callers hear a busy tone even when the line is free.', 'Control office cannot reach us on this line.'],
  OUTGOING_NOT_WORKING: ['Cannot dial out, calls drop immediately.', 'Outgoing calls give a fast busy tone.', 'Unable to call the control office from this line.'],
  VOICE_QUALITY: ['Heavy noise and crackling on calls.', 'Voice is very faint at both ends.', 'Echo and humming during calls.'],
  FREQUENT_DISCONNECTION: ['Calls cut after a minute or two.', 'Line drops several times a day.', 'Disconnects whenever a train passes nearby.'],
  OTHER: ['Instrument keypad is not working properly.', 'Ringer does not ring for incoming calls.', 'Need the line shifted to the new room.'],
};
const RESOLUTIONS = [
  'Cable fault repaired; line tested and working.',
  'Faulty instrument replaced.',
  'Exchange-side fault corrected.',
  'Loose connection at the junction box fixed.',
  'Damaged drop wire replaced after the rain.',
];

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function main() {
  // 1. Remove old non-SCoR samples (and their dev complaints)
  const old = await prisma.landline.findMany({ where: { landlineNumber: { in: OLD_SAMPLE } }, select: { id: true } });
  if (old.length) {
    const ids = old.map((o) => o.id);
    const c = await prisma.complaint.deleteMany({ where: { landlineId: { in: ids } } });
    const l = await prisma.landline.deleteMany({ where: { id: { in: ids } } });
    console.log(`Removed ${l.count} old non-SCoR sample landline(s) and ${c.count} complaint(s).`);
  }

  // 2. SCoR sample landlines
  const lines = generateScorSample();
  const { count } = await prisma.landline.createMany({
    data: lines.map(({ landlineId, ...l }) => l),
    skipDuplicates: true,
  });
  console.log(`Inserted ${count} SCoR sample landline(s) (${lines.length} in the sample set).`);

  // 3. Sample complaints (only once)
  const dbLines = await prisma.landline.findMany({
    where: { landlineNumber: { in: lines.map((l) => l.landlineNumber) } },
    select: { id: true, landlineNumber: true, operationalStatus: true },
  });
  const existing = await prisma.complaint.count({ where: { landlineId: { in: dbLines.map((l) => l.id) } } });
  if (existing >= 20) {
    console.log(`Sample complaints already present (${existing}) — skipped.`);
  } else {
    const r = rng(777);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const staff = await prisma.admin.findMany({ where: { isActive: true, role: { in: ['SUPER_ADMIN', 'ADMIN', 'STAFF'] } }, select: { id: true } });
    const cats = Object.keys(COMPLAINT_CATEGORIES);
    const now = Date.now();
    let made = 0;
    for (let i = 0; i < 80; i += 1) {
      // Inactive lines and a few repeat lines get more complaints
      const line = r() < 0.3 ? pick(dbLines.filter((l) => l.operationalStatus === 'INACTIVE')) ?? pick(dbLines) : pick(dbLines);
      const category = pick(cats);
      const createdAt = new Date(now - Math.floor(r() * 90 * 24 * 3600e3) - 3600e3);
      const dueAt = new Date(createdAt.getTime() + SLA_HOURS[category] * 3600e3);
      const age = now - createdAt.getTime();
      // Older complaints are more likely finished
      const roll = r();
      let status;
      if (age < 2 * 86400e3) status = roll < 0.5 ? 'SUBMITTED' : roll < 0.8 ? 'UNDER_REVIEW' : 'IN_PROGRESS';
      else if (age < 7 * 86400e3) status = roll < 0.15 ? 'SUBMITTED' : roll < 0.35 ? 'IN_PROGRESS' : roll < 0.85 ? 'RESOLVED' : 'REJECTED';
      else status = roll < 0.05 ? 'IN_PROGRESS' : roll < 0.45 ? 'RESOLVED' : roll < 0.92 ? 'CLOSED' : 'REJECTED';

      const steps = { SUBMITTED: ['SUBMITTED'], UNDER_REVIEW: ['SUBMITTED', 'UNDER_REVIEW'], IN_PROGRESS: ['SUBMITTED', 'UNDER_REVIEW', 'IN_PROGRESS'], RESOLVED: ['SUBMITTED', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED'], CLOSED: ['SUBMITTED', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'], REJECTED: ['SUBMITTED', 'UNDER_REVIEW', 'REJECTED'] }[status];
      // Resolution time: mostly within SLA, some late
      const resolveHours = SLA_HOURS[category] * (0.3 + r() * 1.2);
      const resolvedAt = ['RESOLVED', 'CLOSED'].includes(status) ? new Date(Math.min(now - 600e3, createdAt.getTime() + resolveHours * 3600e3)) : null;
      const resolution = resolvedAt ? pick(RESOLUTIONS) : null;
      const rejection = status === 'REJECTED' ? 'This number belongs to a private subscriber, not a railway office.' : null;
      const mobile = `90000${String(10000 + Math.floor(r() * 89999)).slice(0, 5)}`;
      const assignee = staff.length && status !== 'SUBMITTED' ? pick(staff).id : null;

      await prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw`
          INSERT INTO complaint_sequences (year, last_value) VALUES (${createdAt.getFullYear()}, 1)
          ON CONFLICT (year) DO UPDATE SET last_value = complaint_sequences.last_value + 1 RETURNING last_value`;
        const complaintNumber = `RLY-CMP-${createdAt.getFullYear()}-${String(Number(rows[0].last_value)).padStart(4, '0')}`;
        const lastAt = resolvedAt ?? new Date(Math.min(now - 300e3, createdAt.getTime() + steps.length * 5 * 3600e3));
        const c = await tx.complaint.create({
          data: {
            complaintNumber,
            landlineId: line.id,
            mobileNumber: encrypt(mobile),
            mobileNumberHash: hmac(`mobile:${mobile}`),
            mobileLast4: mobile.slice(-4),
            complaintCategory: category,
            description: pick(DESCRIPTIONS[category]),
            status,
            resolutionRemarks: resolution ?? (status === 'IN_PROGRESS' ? 'Lineman has been sent to the office.' : null),
            rejectionReason: rejection,
            assignedToId: assignee,
            assignedAt: assignee ? new Date(createdAt.getTime() + 2 * 3600e3) : null,
            dueAt,
            resolvedAt,
            createdAt,
            updatedAt: lastAt,
          },
        });
        for (let s = 0; s < steps.length; s += 1) {
          const at = s === steps.length - 1 ? lastAt : new Date(createdAt.getTime() + s * ((lastAt - createdAt) / Math.max(1, steps.length - 1)));
          await tx.complaintHistory.create({
            data: {
              complaintId: c.id,
              previousStatus: s === 0 ? null : steps[s - 1],
              newStatus: steps[s],
              publicRemarks:
                s === 0 ? 'Complaint registered.' : steps[s] === 'RESOLVED' ? resolution : steps[s] === 'REJECTED' ? `Rejected: ${rejection}` : steps[s] === 'IN_PROGRESS' ? 'Lineman has been sent to the office.' : null,
              updatedById: s === 0 ? null : assignee,
              createdAt: at,
            },
          });
        }
        if (resolvedAt && r() < 0.55) {
          const rating = r() < 0.7 ? 4 + Math.round(r()) : 1 + Math.floor(r() * 3);
          await tx.complaintFeedback.create({
            data: { complaintId: c.id, rating, comment: rating >= 4 ? 'Quick response, thank you.' : 'Took longer than expected.', createdAt: new Date(resolvedAt.getTime() + 3600e3) },
          });
        }
      });
      made += 1;
    }
    console.log(`Inserted ${made} sample complaint(s).`);
  }

  // 4. CSV copies for Excel / sharing
  const outDir = path.resolve(__dirname, '../../docs/sample-data');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, 'scor-landlines-sample.csv'),
    toCsv(lines, [
      { header: 'landline_id', get: (l) => l.landlineId },
      { header: 'landline_number', get: (l) => l.landlineNumber },
      { header: 'department', get: (l) => l.department },
      { header: 'office_name', get: (l) => l.officeName },
      { header: 'railway_division', get: (l) => l.railwayDivision },
      { header: 'location', get: (l) => l.location },
      { header: 'section', get: (l) => l.section },
      { header: 'operational_status', get: (l) => l.operationalStatus },
      { header: 'is_public', get: (l) => l.isPublic },
      { header: 'latitude', get: (l) => l.latitude },
      { header: 'longitude', get: (l) => l.longitude },
    ]),
  );
  const complaints = await prisma.complaint.findMany({
    where: { landline: { landlineNumber: { in: lines.map((l) => l.landlineNumber) } } },
    orderBy: { createdAt: 'asc' },
    include: { landline: { select: { landlineNumber: true, officeName: true, railwayDivision: true } }, feedback: { select: { rating: true } } },
  });
  fs.writeFileSync(
    path.join(outDir, 'scor-complaints-sample.csv'),
    toCsv(complaints, [
      { header: 'complaint_id', get: (c) => c.complaintNumber },
      { header: 'landline_number', get: (c) => c.landline.landlineNumber },
      { header: 'office_name', get: (c) => c.landline.officeName },
      { header: 'railway_division', get: (c) => c.landline.railwayDivision },
      { header: 'category', get: (c) => COMPLAINT_CATEGORIES[c.complaintCategory] },
      { header: 'status', get: (c) => COMPLAINT_STATUSES[c.status] },
      { header: 'description', get: (c) => c.description },
      { header: 'submitted_at', get: (c) => c.createdAt },
      { header: 'resolved_at', get: (c) => c.resolvedAt },
      { header: 'rating', get: (c) => c.feedback?.rating },
    ]),
  );
  console.log(`Wrote CSV files to ${outDir}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
