const prisma = require('../config/prisma');
const HttpError = require('../utils/httpError');
const { publish } = require('./liveEvents');
const { cached, invalidate } = require('../utils/cache');
const { OPEN_STATUSES } = require('../config/constants');

const publicSelect = {
  id: true,
  title: true,
  details: true,
  railwayDivision: true,
  numberPrefixes: true,
  status: true,
  startedAt: true,
  expectedRestoreAt: true,
  resolvedAt: true,
};

/** Does this outage cover the given landline? */
function covers(outage, landlineNumber, railwayDivision) {
  if (outage.numberPrefixes.length) return outage.numberPrefixes.some((p) => landlineNumber.startsWith(p));
  if (outage.railwayDivision) return outage.railwayDivision.toLowerCase() === String(railwayDivision ?? '').toLowerCase();
  return false; // general notice, not tied to specific lines
}

const listActive = () =>
  cached('outages', 60, () =>
    prisma.outage.findMany({ where: { status: 'ACTIVE' }, select: publicSelect, orderBy: { startedAt: 'desc' }, take: 50 }),
  );

async function activeFor(landlineNumber, railwayDivision) {
  const active = await listActive();
  return active.filter((o) => covers(o, landlineNumber, railwayDivision));
}

async function listAdmin({ status }) {
  const items = await prisma.outage.findMany({
    where: status ? { status } : {},
    orderBy: [{ status: 'asc' }, { startedAt: 'desc' }],
    take: 200,
    include: { createdBy: { select: { username: true } } },
  });
  // How many open complaints each outage currently covers (helps decide what to close together).
  const open = await prisma.complaint.findMany({
    where: { status: { in: OPEN_STATUSES } },
    select: { landline: { select: { landlineNumber: true, railwayDivision: true } } },
  });
  return {
    items: items.map((o) => ({
      ...o,
      openComplaints: open.filter((c) => covers(o, c.landline.landlineNumber, c.landline.railwayDivision)).length,
    })),
  };
}

async function create(data, adminId) {
  const outage = await prisma.outage.create({ data: { ...data, createdById: adminId }, select: publicSelect });
  invalidate('outages');
  publish('outage.changed', { id: outage.id, status: outage.status, title: outage.title });
  return outage;
}

async function update(id, data) {
  const current = await prisma.outage.findUnique({ where: { id } });
  if (!current) throw new HttpError(404, 'Outage not found');
  const resolving = data.status === 'RESOLVED' && current.status !== 'RESOLVED';
  const reopening = data.status === 'ACTIVE' && current.status === 'RESOLVED';
  const outage = await prisma.outage.update({
    where: { id },
    data: { ...data, ...(resolving ? { resolvedAt: new Date() } : {}), ...(reopening ? { resolvedAt: null } : {}) },
    select: publicSelect,
  });
  invalidate('outages');
  publish('outage.changed', { id: outage.id, status: outage.status, title: outage.title });
  return outage;
}

module.exports = { listActive, activeFor, listAdmin, create, update, covers };
