const dashboardService = require('../services/dashboardService');
const notificationService = require('../services/notificationService');
const { listAuditLogs } = require('../services/auditService');

async function overview(_req, res) {
  res.json(await dashboardService.getOverview());
}

async function notifications(req, res) {
  const unreadOnly = req.query.unread === 'true';
  res.json(await notificationService.listNotifications({ unreadOnly }));
}

async function markNotificationsRead(_req, res) {
  const count = await notificationService.markAllRead();
  res.json({ updated: count });
}

async function auditLogs(req, res) {
  res.json(await listAuditLogs(req.validated.query));
}

module.exports = { overview, notifications, markNotificationsRead, auditLogs };
