const prisma = require('../config/prisma');
const { OPEN_STATUSES } = require('../config/constants');

async function getOverview(actor) {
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

  const now = new Date();
  const [overdue, unassigned, myOpen] = await prisma.$transaction([
    prisma.complaint.count({ where: { status: { in: OPEN_STATUSES }, dueAt: { lt: now } } }),
    prisma.complaint.count({ where: { status: { in: OPEN_STATUSES }, assignedToId: null } }),
    prisma.complaint.count({ where: { status: { in: OPEN_STATUSES }, assignedToId: actor?.id ?? '00000000-0000-0000-0000-000000000000' } }),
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
      overdue,
      unassigned,
      myOpen,
      byStatus,
      byCategory: Object.fromEntries(categoryGroups.map((g) => [g.complaintCategory, g._count._all])),
    },
    recentComplaints,
  };
}

/**
 * Public, aggregate-only numbers for the home page. Counts only landlines approved
 * for public access; no complaint details or personal data are exposed.
 */
async function getPublicStats() {
  const publicOnly = { isPublic: true };
  const [publicLandlines, activeLandlines, divisions, departments, totalComplaints, resolvedComplaints] = await prisma.$transaction([
    prisma.landline.count({ where: publicOnly }),
    prisma.landline.count({ where: { ...publicOnly, operationalStatus: 'ACTIVE' } }),
    prisma.landline.findMany({ where: publicOnly, distinct: ['railwayDivision'], select: { railwayDivision: true } }),
    prisma.landline.findMany({ where: publicOnly, distinct: ['department'], select: { department: true } }),
    prisma.complaint.count(),
    prisma.complaint.count({ where: { status: { in: ['RESOLVED', 'CLOSED'] } } }),
  ]);
  return {
    landlines: publicLandlines,
    activeLandlines,
    divisions: divisions.length,
    departments: departments.length,
    complaintsRegistered: totalComplaints,
    complaintsResolved: resolvedComplaints,
    generatedAt: new Date().toISOString(),
  };
}

module.exports = { getOverview, getPublicStats };
