const prisma = require('../config/prisma');
const env = require('../config/env');
const { COMPLAINT_CATEGORIES, ROLES } = require('../config/constants');

/**
 * Admin notification channels:
 *  1. In-app: a row in admin_notifications, shown on the dashboard (always on).
 *  2. Webhook (optional): POST to ADMIN_NOTIFY_WEBHOOK_URL, e.g. an internal
 *     mail/SMS relay or chat-ops endpoint approved by the organisation.
 * The webhook never receives the complainant's mobile number.
 */
async function notifyNewComplaint(complaint, landlineNumber) {
  const title = `New complaint ${complaint.complaintNumber}`;
  const message = `${COMPLAINT_CATEGORIES[complaint.complaintCategory]} reported for landline ${landlineNumber}.`;

  await prisma.adminNotification.create({
    data: { type: 'NEW_COMPLAINT', title, message, complaintId: complaint.id },
  });

  if (env.ADMIN_NOTIFY_WEBHOOK_URL) {
    // Fire-and-forget: a slow webhook must not delay the citizen's submission.
    fetch(env.ADMIN_NOTIFY_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(env.ADMIN_NOTIFY_WEBHOOK_TOKEN ? { Authorization: `Bearer ${env.ADMIN_NOTIFY_WEBHOOK_TOKEN}` } : {}),
      },
      body: JSON.stringify({
        event: 'complaint.created',
        complaintNumber: complaint.complaintNumber,
        category: complaint.complaintCategory,
        landlineNumber,
        createdAt: complaint.createdAt,
        title,
        message,
      }),
      signal: AbortSignal.timeout(5000),
    }).catch((err) => console.error('[notify] webhook failed:', err.message));
  }
}

/** Field staff only get notifications about complaints assigned to them. */
const scopeFor = (actor) => (actor.role === ROLES.STAFF ? { complaint: { assignedToId: actor.id } } : {});

async function listNotifications(actor, { unreadOnly = false, limit = 20 } = {}) {
  const scope = scopeFor(actor);
  const where = unreadOnly ? { ...scope, isRead: false } : scope;
  const [items, unreadCount] = await prisma.$transaction([
    prisma.adminNotification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { complaint: { select: { id: true, complaintNumber: true, status: true } } },
    }),
    prisma.adminNotification.count({ where: { ...scope, isRead: false } }),
  ]);
  return { items, unreadCount };
}

async function markAllRead(actor) {
  const { count } = await prisma.adminNotification.updateMany({ where: { ...scopeFor(actor), isRead: false }, data: { isRead: true } });
  return count;
}

module.exports = { notifyNewComplaint, listNotifications, markAllRead };
