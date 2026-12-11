const noticeService = require('../services/noticeService');
const reportService = require('../services/reportService');
const adminUserService = require('../services/adminUserService');
const { logAudit } = require('../services/auditService');
const { toCsv, sendCsv, stamp } = require('../services/exportService');

// ---------- Notices ----------
async function listNotices(req, res) {
  res.json(await noticeService.listAdmin(req.validated.query));
}

async function createNotice(req, res) {
  const notice = await noticeService.create(req.validated.body, req.admin.id);
  await logAudit(req, { action: 'NOTICE_CREATED', entityType: 'Notice', entityId: notice.id, details: { title: notice.title, status: notice.status } });
  res.status(201).json({ notice, message: notice.status === 'PUBLISHED' ? 'Notice published' : 'Draft saved' });
}

async function updateNotice(req, res) {
  const notice = await noticeService.update(req.validated.params.id, req.validated.body);
  await logAudit(req, { action: 'NOTICE_UPDATED', entityType: 'Notice', entityId: notice.id, details: { title: notice.title, status: notice.status } });
  res.json({ notice, message: 'Notice updated' });
}

async function deleteNotice(req, res) {
  const notice = await noticeService.remove(req.validated.params.id);
  await logAudit(req, { action: 'NOTICE_DELETED', entityType: 'Notice', entityId: notice.id, details: { title: notice.title } });
  res.json({ message: 'Notice deleted' });
}

// ---------- Reports ----------
function range(q) {
  const to = q.to ? new Date(q.to) : new Date();
  const from = q.from ? new Date(q.from) : new Date(to.getFullYear(), to.getMonth() - 5, 1);
  // `to` is inclusive for the user; query uses < next day.
  const toExclusive = new Date(to);
  toExclusive.setHours(24, 0, 0, 0);
  return { from, to: toExclusive };
}

async function report(req, res) {
  res.json(await reportService.getReport(range(req.validated.query)));
}

async function reportCsv(req, res) {
  const r = await reportService.getReport(range(req.validated.query));
  const rows = [
    ...r.monthly.map((m) => ({ section: 'Monthly', key: m.month, a: m.registered, b: m.resolved })),
    ...r.byCategory.map((c) => ({ section: 'Category', key: c.label, a: c.count, b: '' })),
    ...r.byDivision.map((c) => ({ section: 'Division', key: c.label, a: c.count, b: '' })),
    ...r.byStatus.map((c) => ({ section: 'Status', key: c.label, a: c.count, b: '' })),
    ...r.topLandlines.map((t) => ({ section: 'Top landlines', key: `${t.landlineNumber} ${t.officeName}`, a: t.count, b: '' })),
  ];
  const csv = toCsv(rows, [
    { header: 'section', get: (x) => x.section },
    { header: 'item', get: (x) => x.key },
    { header: 'registered_or_count', get: (x) => x.a },
    { header: 'resolved', get: (x) => x.b },
  ]);
  await logAudit(req, { action: 'REPORT_EXPORTED', entityType: 'Report' });
  sendCsv(res, `complaint-report-${stamp()}.csv`, csv);
}

// ---------- Admin users (super admin) ----------
async function listUsers(_req, res) {
  res.json(await adminUserService.list());
}

async function createUser(req, res) {
  const { admin, temporaryPassword } = await adminUserService.create(req.validated.body);
  await logAudit(req, { action: 'ADMIN_CREATED', entityType: 'Admin', entityId: admin.id, details: { username: admin.username, role: admin.role } });
  res.status(201).json({ admin, temporaryPassword, message: 'Account created. Share the temporary password securely — it is shown only once.' });
}

async function updateUser(req, res) {
  const { before, admin } = await adminUserService.update(req.admin.id, req.validated.params.id, req.validated.body);
  await logAudit(req, {
    action: 'ADMIN_UPDATED',
    entityType: 'Admin',
    entityId: admin.id,
    details: { username: admin.username, role: { from: before.role, to: admin.role }, isActive: { from: before.isActive, to: admin.isActive } },
  });
  res.json({ admin, message: 'Account updated' });
}

async function resetUserPassword(req, res) {
  const { temporaryPassword } = await adminUserService.resetPassword(req.admin.id, req.validated.params.id);
  await logAudit(req, { action: 'ADMIN_PASSWORD_RESET', entityType: 'Admin', entityId: req.validated.params.id });
  res.json({ temporaryPassword, message: 'Password reset. The user must change it at next sign-in.' });
}

async function resetUserTwoFactor(req, res) {
  await adminUserService.resetTwoFactor(req.admin.id, req.validated.params.id);
  await logAudit(req, { action: 'ADMIN_2FA_RESET', entityType: 'Admin', entityId: req.validated.params.id });
  res.json({ message: 'Two-step login turned off for this account.' });
}

module.exports = {
  listNotices,
  createNotice,
  updateNotice,
  deleteNotice,
  report,
  reportCsv,
  listUsers,
  createUser,
  updateUser,
  resetUserPassword,
  resetUserTwoFactor,
};
