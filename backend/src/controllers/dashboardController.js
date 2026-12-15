const dashboardService = require('../services/dashboardService');
const notificationService = require('../services/notificationService');
const { listAuditLogs } = require('../services/auditService');

async function overview(req, res) {
  res.json(await dashboardService.getOverview(req.admin));
}

async function notifications(req, res) {
  const unreadOnly = req.query.unread === 'true';
  res.json(await notificationService.listNotifications(req.admin, { unreadOnly }));
}

async function markNotificationsRead(req, res) {
  const count = await notificationService.markAllRead(req.admin);
  res.json({ updated: count });
}

async function auditLogs(req, res) {
  res.json(await listAuditLogs(req.validated.query));
}

module.exports = { overview, notifications, markNotificationsRead, auditLogs };
