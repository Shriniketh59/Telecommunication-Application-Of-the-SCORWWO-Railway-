const prisma = require('../config/prisma');
const HttpError = require('../utils/httpError');
const { cached, invalidate } = require('../utils/cache');

/** Published, already live and not expired. */
const liveWhere = () => {
  const now = new Date();
  return {
    status: 'PUBLISHED',
    publishedAt: { lte: now },
    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
  };
};

const publicSelect = {
  id: true,
  title: true,
  body: true,
  category: true,
  linkUrl: true,
  isPinned: true,
  publishedAt: true,
  expiresAt: true,
};

async function listPublic({ page, pageSize, category }) {
  const where = { ...liveWhere(), ...(category ? { category } : {}) };
  const [items, total] = await prisma.$transaction([
    prisma.notice.findMany({
      where,
      select: publicSelect,
      orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.notice.count({ where }),
  ]);
  return { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

async function getPublic(id) {
  const notice = await prisma.notice.findFirst({ where: { id, ...liveWhere() }, select: publicSelect });
  if (!notice) throw new HttpError(404, 'Notice not found');
  return notice;
}

const ticker = () =>
  cached('ticker', 60, () =>
    prisma.notice.findMany({
      where: { ...liveWhere(), showInTicker: true },
      select: { id: true, title: true, linkUrl: true },
      orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
      take: 10,
    }),
  );

async function listAdmin({ page, pageSize, status, category, q }) {
  const where = {
    ...(status ? { status } : {}),
    ...(category ? { category } : {}),
    ...(q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { body: { contains: q, mode: 'insensitive' } }] } : {}),
  };
  const [items, total] = await prisma.$transaction([
    prisma.notice.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { createdBy: { select: { username: true } } },
    }),
    prisma.notice.count({ where }),
  ]);
  return { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

async function create(data, adminId) {
  const notice = await prisma.notice.create({
    data: { ...data, createdById: adminId, publishedAt: data.status === 'PUBLISHED' ? new Date() : null },
  });
  invalidate('ticker');
  return notice;
}

async function update(id, data) {
  const current = await prisma.notice.findUnique({ where: { id } });
  if (!current) throw new HttpError(404, 'Notice not found');
  const publishing = data.status === 'PUBLISHED' && current.status !== 'PUBLISHED';
  const notice = await prisma.notice.update({
    where: { id },
    data: { ...data, ...(publishing ? { publishedAt: new Date() } : {}) },
  });
  invalidate('ticker');
  return notice;
}

async function remove(id) {
  const current = await prisma.notice.findUnique({ where: { id } });
  if (!current) throw new HttpError(404, 'Notice not found');
  await prisma.notice.delete({ where: { id } });
  invalidate('ticker');
  return current;
}

module.exports = { listPublic, getPublic, ticker, listAdmin, create, update, remove };
