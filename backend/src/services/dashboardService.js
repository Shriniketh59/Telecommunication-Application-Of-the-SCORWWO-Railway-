const prisma = require('../config/prisma');
const { OPEN_STATUSES, complaintScope } = require('../config/constants');
const { cached } = require('../utils/cache');

const HOUR = 3600000;
const DAY = 24 * HOUR;

const sum = (counts, keys) => keys.reduce((n, k) => n + (counts[k] ?? 0), 0);
const toCounts = (groups, key) => Object.fromEntries(groups.map((g) => [g[key], g._count._all]));

const lineSelect = { select: { landlineNumber: true, officeName: true } };
const queueSelect = { id: true, complaintNumber: true, status: true, dueAt: true, landline: lineSelect };

async function getOverview(actor) {
  const now = new Date();
  const weekAgo = new Date(now - 7 * DAY);
  const twoWeeksAgo = new Date(now - 14 * DAY);
  const mine = complaintScope(actor);

  const [lines, statusGroups, categoryGroups, [n], [chronic], atRisk, myQueue, activity] = await Promise.all([
    prisma.landline.groupBy({ by: ['operationalStatus'], _count: { _all: true } }),
    prisma.complaint.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.complaint.groupBy({ by: ['complaintCategory'], _count: { _all: true } }),
    // All the single numbers in one pass over the table.
    prisma.$queryRaw`
      SELECT COUNT(*) FILTER (WHERE open AND due_at < ${now})::int AS overdue,
             COUNT(*) FILTER (WHERE open AND assigned_to IS NULL)::int AS unassigned,
             COUNT(*) FILTER (WHERE open AND assigned_to = ${actor.id}::uuid)::int AS "myOpen",
             COUNT(*) FILTER (WHERE created_at >= ${weekAgo})::int AS "newThisWeek",
             COUNT(*) FILTER (WHERE created_at >= ${twoWeeksAgo} AND created_at < ${weekAgo})::int AS "newLastWeek",
             COUNT(*) FILTER (WHERE resolved_at >= ${weekAgo})::int AS "resolvedThisWeek",
             COUNT(*) FILTER (WHERE resolved_at >= ${twoWeeksAgo} AND resolved_at < ${weekAgo})::int AS "resolvedLastWeek"
        FROM (SELECT *, status::text = ANY(${OPEN_STATUSES}) AS open FROM complaints) c`,
    prisma.$queryRaw`
      SELECT COUNT(*)::int AS lines
        FROM (SELECT 1 FROM complaints WHERE created_at >= ${new Date(now - 30 * DAY)} GROUP BY landline_id HAVING COUNT(*) >= 3) t`,
    prisma.complaint.findMany({
      where: { ...mine, status: { in: OPEN_STATUSES }, dueAt: { lte: new Date(now.getTime() + 4 * HOUR) } },
      orderBy: { dueAt: 'asc' },
      take: 8,
      select: { ...queueSelect, assignedTo: { select: { username: true } } },
    }),
    prisma.complaint.findMany({
      where: { assignedToId: actor.id, status: { in: OPEN_STATUSES } },
      orderBy: { dueAt: 'asc' },
      take: 6,
      select: queueSelect,
    }),
    prisma.complaintHistory.findMany({
      where: { complaint: mine },
      orderBy: { createdAt: 'desc' },
      take: 12,
      select: {
        id: true,
        previousStatus: true,
        newStatus: true,
        createdAt: true,
        updatedBy: { select: { username: true } },
        complaint: { select: { id: true, complaintNumber: true } },
      },
    }),
  ]);

  const byStatus = toCounts(statusGroups, 'status');
  const byLine = toCounts(lines, 'operationalStatus');
  const { overdue, unassigned, myOpen, ...trends } = n;

  return {
    chronicLines: chronic.lines,
    trends,
    atRisk: atRisk.map((c) => ({ ...c, overdue: c.dueAt < now })),
    myQueue,
    activity,
    landlines: { total: sum(byLine, ['ACTIVE', 'INACTIVE']), active: byLine.ACTIVE ?? 0, inactive: byLine.INACTIVE ?? 0 },
    complaints: {
      total: sum(byStatus, Object.keys(byStatus)),
      pending: sum(byStatus, OPEN_STATUSES),
      resolved: sum(byStatus, ['RESOLVED', 'CLOSED']),
      rejected: byStatus.REJECTED ?? 0,
      overdue,
      unassigned,
      myOpen,
      byStatus,
      byCategory: toCounts(categoryGroups, 'complaintCategory'),
    },
  };
}

/**
 * Public, aggregate-only numbers for the home page. Counts only landlines approved
 * for public access; no complaint details or personal data are exposed.
 */
const getPublicStats = () =>
  cached('stats', 60, async () => {
    const [[lines], [complaints]] = await Promise.all([
      prisma.$queryRaw`
        SELECT COUNT(*)::int AS landlines,
               COUNT(*) FILTER (WHERE operational_status = 'ACTIVE')::int AS "activeLandlines",
               COUNT(DISTINCT railway_division)::int AS divisions,
               COUNT(DISTINCT department)::int AS departments
          FROM landlines WHERE is_public`,
      prisma.$queryRaw`
        SELECT COUNT(*)::int AS "complaintsRegistered",
               COUNT(*) FILTER (WHERE status IN ('RESOLVED', 'CLOSED'))::int AS "complaintsResolved"
          FROM complaints`,
    ]);
    return { ...lines, ...complaints, generatedAt: new Date().toISOString() };
  });

module.exports = { getOverview, getPublicStats };
