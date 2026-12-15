const prisma = require('../config/prisma');
const HttpError = require('../utils/httpError');
const { normalizeLandline } = require('../utils/normalize');
const { invalidate } = require('../utils/cache');

async function listLandlines({ page, pageSize, q, status, division, department, sortBy, sortDir }) {
  const where = {};
  if (status) where.operationalStatus = status;
  if (division) where.railwayDivision = { equals: division, mode: 'insensitive' };
  if (department) where.department = { equals: department, mode: 'insensitive' };
  if (q) {
    const digits = normalizeLandline(q);
    where.OR = [
      ...(digits ? [{ landlineNumber: { contains: digits } }] : []),
      { officeName: { contains: q, mode: 'insensitive' } },
      { department: { contains: q, mode: 'insensitive' } },
      { railwayDivision: { contains: q, mode: 'insensitive' } },
      { location: { contains: q, mode: 'insensitive' } },
    ];
  }

  const [items, total] = await prisma.$transaction([
    prisma.landline.findMany({
      where,
      orderBy: { [sortBy]: sortDir },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { _count: { select: { complaints: true } } },
    }),
    prisma.landline.count({ where }),
  ]);
  return { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

async function getLandline(id) {
  const landline = await prisma.landline.findUnique({
    where: { id },
    include: { _count: { select: { complaints: true } } },
  });
  if (!landline) throw new HttpError(404, 'Landline record not found');
  return landline;
}

async function assertUnique(landlineNumber, excludeId) {
  const existing = await prisma.landline.findUnique({ where: { landlineNumber }, select: { id: true } });
  if (existing && existing.id !== excludeId) {
    throw new HttpError(409, `Landline number ${landlineNumber} already exists`);
  }
}

async function isDuplicate(landlineNumber, excludeId) {
  const existing = await prisma.landline.findUnique({ where: { landlineNumber }, select: { id: true } });
  return Boolean(existing && existing.id !== excludeId);
}

async function createLandline(data) {
  await assertUnique(data.landlineNumber);
  const landline = await prisma.landline.create({ data });
  invalidate('directory', 'stats');
  return landline;
}

async function updateLandline(id, data) {
  const before = await getLandline(id);
  if (data.landlineNumber && data.landlineNumber !== before.landlineNumber) {
    await assertUnique(data.landlineNumber, id);
  }
  const after = await prisma.landline.update({ where: { id }, data });
  invalidate('directory', 'stats');
  return { before, after };
}

async function deleteLandline(id) {
  const landline = await getLandline(id);
  if (landline._count.complaints > 0) {
    throw new HttpError(
      409,
      `This landline has ${landline._count.complaints} complaint(s) on record and cannot be deleted. Deactivate it instead.`,
    );
  }
  await prisma.landline.delete({ where: { id } });
  invalidate('directory', 'stats');
  return landline;
}

async function getFilterOptions() {
  const [divisions, departments] = await prisma.$transaction([
    prisma.landline.findMany({ distinct: ['railwayDivision'], select: { railwayDivision: true }, orderBy: { railwayDivision: 'asc' } }),
    prisma.landline.findMany({ distinct: ['department'], select: { department: true }, orderBy: { department: 'asc' } }),
  ]);
  return {
    divisions: divisions.map((d) => d.railwayDivision),
    departments: departments.map((d) => d.department),
  };
}

module.exports = {
  listLandlines,
  getLandline,
  isDuplicate,
  createLandline,
  updateLandline,
  deleteLandline,
  getFilterOptions,
};
