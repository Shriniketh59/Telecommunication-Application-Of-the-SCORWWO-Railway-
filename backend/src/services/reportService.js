const prisma = require('../config/prisma');
const { COMPLAINT_CATEGORIES, COMPLAINT_STATUSES } = require('../config/constants');

const num = (v) => (typeof v === 'bigint' ? Number(v) : v == null ? 0 : Number(v));

/**
 * Complaint analytics for a date range (complaints *registered* in the range).
 * Everything is computed in SQL; no personal data leaves the database.
 */
async function getReport({ from, to }) {
  const [monthly, byCategory, byStatus, byDivision, topLandlines, resolution, feedback, ratingDist] = await Promise.all([
    prisma.$queryRaw`
      SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month,
             COUNT(*) AS registered,
             COUNT(*) FILTER (WHERE status IN ('RESOLVED','CLOSED')) AS resolved
        FROM complaints
       WHERE created_at >= ${from} AND created_at < ${to}
       GROUP BY 1 ORDER BY 1`,
    prisma.$queryRaw`
      SELECT complaint_category::text AS key, COUNT(*) AS count
        FROM complaints WHERE created_at >= ${from} AND created_at < ${to}
       GROUP BY 1 ORDER BY 2 DESC`,
    prisma.$queryRaw`
      SELECT status::text AS key, COUNT(*) AS count
        FROM complaints WHERE created_at >= ${from} AND created_at < ${to}
       GROUP BY 1 ORDER BY 2 DESC`,
    prisma.$queryRaw`
      SELECT l.railway_division AS key, COUNT(*) AS count
        FROM complaints c JOIN landlines l ON l.id = c.landline_id
       WHERE c.created_at >= ${from} AND c.created_at < ${to}
       GROUP BY 1 ORDER BY 2 DESC LIMIT 15`,
    prisma.$queryRaw`
      SELECT l.landline_number AS "landlineNumber", l.office_name AS "officeName", l.railway_division AS "railwayDivision", COUNT(*) AS count
        FROM complaints c JOIN landlines l ON l.id = c.landline_id
       WHERE c.created_at >= ${from} AND c.created_at < ${to}
       GROUP BY 1, 2, 3 ORDER BY 4 DESC, 1 LIMIT 10`,
    prisma.$queryRaw`
      SELECT COUNT(*) AS resolved,
             AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600) AS avg_hours,
             PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600) AS median_hours,
             COUNT(*) FILTER (WHERE due_at IS NOT NULL) AS with_due,
             COUNT(*) FILTER (WHERE due_at IS NOT NULL AND resolved_at <= due_at) AS on_time
        FROM complaints
       WHERE resolved_at IS NOT NULL AND created_at >= ${from} AND created_at < ${to}`,
    prisma.$queryRaw`
      SELECT COUNT(*) AS count, AVG(f.rating) AS avg
        FROM complaint_feedback f JOIN complaints c ON c.id = f.complaint_id
       WHERE c.created_at >= ${from} AND c.created_at < ${to}`,
    prisma.$queryRaw`
      SELECT f.rating AS key, COUNT(*) AS count
        FROM complaint_feedback f JOIN complaints c ON c.id = f.complaint_id
       WHERE c.created_at >= ${from} AND c.created_at < ${to}
       GROUP BY 1`,
  ]);

  const r = resolution[0] ?? {};
  const withDue = num(r.with_due);
  const totals = byStatus.reduce((sum, s) => sum + num(s.count), 0);
  const dist = Object.fromEntries([1, 2, 3, 4, 5].map((k) => [k, 0]));
  for (const d of ratingDist) dist[num(d.key)] = num(d.count);

  return {
    range: { from, to },
    totals: {
      registered: totals,
      resolved: num(r.resolved),
      avgResolutionHours: r.avg_hours == null ? null : Math.round(Number(r.avg_hours) * 10) / 10,
      medianResolutionHours: r.median_hours == null ? null : Math.round(Number(r.median_hours) * 10) / 10,
      slaCompliancePercent: withDue ? Math.round((num(r.on_time) / withDue) * 1000) / 10 : null,
    },
    monthly: monthly.map((m) => ({ month: m.month, registered: num(m.registered), resolved: num(m.resolved) })),
    byCategory: byCategory.map((c) => ({ key: c.key, label: COMPLAINT_CATEGORIES[c.key] ?? c.key, count: num(c.count) })),
    byStatus: byStatus.map((c) => ({ key: c.key, label: COMPLAINT_STATUSES[c.key] ?? c.key, count: num(c.count) })),
    byDivision: byDivision.map((c) => ({ key: c.key, label: c.key, count: num(c.count) })),
    topLandlines: topLandlines.map((t) => ({ ...t, count: num(t.count) })),
    feedback: {
      count: num(feedback[0]?.count),
      averageRating: feedback[0]?.avg == null ? null : Math.round(Number(feedback[0].avg) * 10) / 10,
      distribution: dist,
    },
  };
}

module.exports = { getReport };
