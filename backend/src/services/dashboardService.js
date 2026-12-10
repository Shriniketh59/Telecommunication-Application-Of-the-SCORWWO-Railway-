const prisma = require('../config/prisma');

async function getOverview() {
  const [
    totalLandlines,
    activeLandlines,
    inactiveLandlines,
    totalComplaints,
    statusGroups,
    categoryGroups,
    recentComplaints,
  ] = await prisma.$transaction([
    prisma.landline.count(),
    prisma.landline.count({ where: { operationalStatus: 'ACTIVE' } }),
    prisma.landline.count({ where: { operationalStatus: 'INACTIVE' } }),
    prisma.complaint.count(),
    prisma.complaint.groupBy({ by: ['status'], _count: { _all: true }, orderBy: { status: 'asc' } }),
    prisma.complaint.groupBy({ by: ['complaintCategory'], _count: { _all: true }, orderBy: { complaintCategory: 'asc' } }),
    prisma.complaint.findMany({
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: {
        id: true,
        complaintNumber: true,
        status: true,
        complaintCategory: true,
        createdAt: true,
        landline: { select: { landlineNumber: true, officeName: true } },
      },
    }),
  ]);

  const byStatus = Object.fromEntries(statusGroups.map((g) => [g.status, g._count._all]));
  const pendingStatuses = ['SUBMITTED', 'UNDER_REVIEW', 'IN_PROGRESS'];

  return {
    landlines: { total: totalLandlines, active: activeLandlines, inactive: inactiveLandlines },
    complaints: {
      total: totalComplaints,
      pending: pendingStatuses.reduce((sum, s) => sum + (byStatus[s] ?? 0), 0),
      resolved: (byStatus.RESOLVED ?? 0) + (byStatus.CLOSED ?? 0),
      rejected: byStatus.REJECTED ?? 0,
      byStatus,
      byCategory: Object.fromEntries(categoryGroups.map((g) => [g.complaintCategory, g._count._all])),
    },
    recentComplaints,
  };
}

module.exports = { getOverview };
