const prisma = require('../config/prisma');

/**
 * Records an admin action. Never throws — audit failures are logged, not surfaced.
 * Pass `tx` to write inside an existing transaction.
 */
async function logAudit(req, { action, entityType, entityId = null, details = null }, tx = prisma) {
  try {
    await tx.auditLog.create({
      data: {
        adminId: req?.admin?.id ?? null,
        action,
        entityType,
        entityId: entityId ? String(entityId) : null,
        details: details ?? undefined,
        ipAddress: req?.ip?.slice(0, 64) ?? null,
        userAgent: req?.get?.('user-agent')?.slice(0, 255) ?? null,
      },
    });
  } catch (err) {
    console.error('[audit] failed to write audit log', err);
  }
}

async function listAuditLogs({ page, pageSize, action, entityType, adminId }) {
  const where = {
    ...(action ? { action } : {}),
    ...(entityType ? { entityType } : {}),
    ...(adminId ? { adminId } : {}),
  };
  const [items, total] = await prisma.$transaction([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { admin: { select: { username: true, role: true } } },
    }),
    prisma.auditLog.count({ where }),
  ]);
  return { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

module.exports = { logAudit, listAuditLogs };
