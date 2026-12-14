const { Router } = require('express');
const { z } = require('zod');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const csrfProtection = require('../middleware/csrf');
const { importUpload } = require('../middleware/upload');
const { ROLES, WRITE_ROLES, COMPLAINT_ROLES, REPORT_ROLES } = require('../config/constants');
const { uuidParam, pagination } = require('../validators/common');
const landline = require('../controllers/landlineController');
const complaint = require('../controllers/adminComplaintController');
const dashboard = require('../controllers/dashboardController');
const lv = require('../validators/landlineValidators');
const cv = require('../validators/complaintValidators');
const nv = require('../validators/noticeValidators');
const extras = require('../controllers/adminExtrasController');
const outageService = require('../services/outageService');
const ov = require('../validators/outageValidators');
const { subscribe } = require('../services/liveEvents');
const { logAudit } = require('../services/auditService');
const env = require('../config/env');
const prisma = require('../config/prisma');
const HttpError = require('../utils/httpError');

const router = Router();
const ALL = Object.values(ROLES);

// Every admin route: valid session + CSRF token on state-changing requests.
router.use(authenticate, csrfProtection);

// Accounts created or reset by a super admin must set their own password first.
router.use(async (req, _res, next) => {
  const a = await prisma.admin.findUnique({ where: { id: req.admin.id }, select: { mustChangePassword: true } });
  if (a?.mustChangePassword) return next(new HttpError(403, 'Please change your temporary password before continuing.'));
  next();
});

// Productivity tools: bulk actions, reply templates, workload, history, quick search
router.use(require('./adminToolsRoutes'));
// Chat, field jobs, repeat faults, data quality
router.use(require('./adminWorkRoutes'));

// Dashboard
router.get('/dashboard', authorize(...ALL), dashboard.overview);
router.get('/notifications', authorize(...ALL), dashboard.notifications);
router.post('/notifications/read-all', authorize(...ALL), dashboard.markNotificationsRead);

// Landlines
router.get('/landlines', authorize(...ALL), validate({ query: lv.listLandlinesQuery }), landline.list);
router.get('/landlines/filters', authorize(...ALL), landline.filters);
router.get('/landlines/export', authorize(...ALL), validate({ query: lv.listLandlinesQuery }), landline.exportCsv);
router.get('/landlines/check-duplicate', authorize(...ALL), validate({ query: lv.duplicateQuery }), landline.checkDuplicate);
router.get('/landlines/import/template', authorize(...WRITE_ROLES), landline.template);
router.post(
  '/landlines/import',
  authorize(...WRITE_ROLES),
  importUpload.single('file'),
  validate({ query: lv.importQuery }),
  landline.importFile,
);
router.get('/landlines/:id', authorize(...ALL), validate({ params: uuidParam }), landline.get);
router.post('/landlines', authorize(...WRITE_ROLES), validate({ body: lv.createLandlineSchema }), landline.create);
router.put(
  '/landlines/:id',
  authorize(...WRITE_ROLES),
  validate({ params: uuidParam, body: lv.updateLandlineSchema }),
  landline.update,
);
router.patch(
  '/landlines/:id/status',
  authorize(...WRITE_ROLES),
  validate({ params: uuidParam, body: lv.statusSchema }),
  landline.setStatus,
);
router.delete('/landlines/:id', authorize(...WRITE_ROLES), validate({ params: uuidParam }), landline.remove);

// Complaints
router.get('/complaints', authorize(...ALL), validate({ query: cv.listComplaintsQuery }), complaint.list);
router.get('/complaints/assignable', authorize(...ALL), complaint.assignable);
router.get('/complaints/export', authorize(...ALL), validate({ query: cv.listComplaintsQuery }), complaint.exportCsv);
router.get('/complaints/:id', authorize(...ALL), validate({ params: uuidParam }), complaint.get);
router.patch(
  '/complaints/:id',
  authorize(...COMPLAINT_ROLES),
  validate({ params: uuidParam, body: cv.updateComplaintSchema }),
  complaint.update,
);
router.get(
  '/complaints/:id/attachment',
  authorize(...COMPLAINT_ROLES),
  validate({ params: uuidParam }),
  complaint.downloadAttachment,
);

// Live updates (Server-Sent Events). One long-lived GET per open admin tab.
router.get('/events', authorize(...ALL), (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  const NL = '\n';
  res.write(`retry: 5000${NL}${NL}`);
  const me = req.admin;
  const send = (e) => {
    // Field staff only hear about outages and their own complaints.
    if (me.role === ROLES.STAFF && e.type.startsWith('complaint.') && e.data.assignedToId !== me.id) return;
    res.write(`event: ${e.type}${NL}data: ${JSON.stringify({ ...e.data, at: e.at })}${NL}${NL}`);
  };
  const unsubscribe = subscribe(send);
  const heartbeat = setInterval(() => res.write(`: ping${NL}${NL}`), 25_000);
  // End the stream when the session would expire; the browser reconnects and re-authenticates.
  const expiry = setTimeout(() => res.end(), env.JWT_EXPIRES_IN_MINUTES * 60_000);
  req.on('close', () => {
    clearInterval(heartbeat);
    clearTimeout(expiry);
    unsubscribe();
  });
});

// Outages
router.get('/outages', authorize(...ALL), validate({ query: z.object({ status: z.enum(['ACTIVE', 'RESOLVED']).optional() }) }), async (req, res) => {
  res.json(await outageService.listAdmin(req.validated.query));
});
router.post('/outages', authorize(...WRITE_ROLES), validate({ body: ov.createOutageSchema }), async (req, res) => {
  const outage = await outageService.create(req.validated.body, req.admin.id);
  await logAudit(req, { action: 'OUTAGE_CREATED', entityType: 'Outage', entityId: outage.id, details: { title: outage.title } });
  res.status(201).json({ outage, message: 'Outage published' });
});
router.patch('/outages/:id', authorize(...WRITE_ROLES), validate({ params: uuidParam, body: ov.updateOutageSchema }), async (req, res) => {
  const outage = await outageService.update(req.validated.params.id, req.validated.body);
  await logAudit(req, { action: outage.status === 'RESOLVED' ? 'OUTAGE_RESOLVED' : 'OUTAGE_UPDATED', entityType: 'Outage', entityId: outage.id, details: { title: outage.title } });
  res.json({ outage, message: outage.status === 'RESOLVED' ? 'Outage marked resolved' : 'Outage updated' });
});

// Notices & news
router.get('/notices', authorize(...WRITE_ROLES), validate({ query: nv.adminListQuery }), extras.listNotices);
router.post('/notices', authorize(...WRITE_ROLES), validate({ body: nv.createNoticeSchema }), extras.createNotice);
router.put('/notices/:id', authorize(...WRITE_ROLES), validate({ params: uuidParam, body: nv.updateNoticeSchema }), extras.updateNotice);
router.delete('/notices/:id', authorize(...WRITE_ROLES), validate({ params: uuidParam }), extras.deleteNotice);

// Reports
const reportQuery = z
  .object({
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').optional(),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').optional(),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, 'Start date must be before end date');
router.get('/reports', authorize(...REPORT_ROLES), validate({ query: reportQuery }), extras.report);
router.get('/reports/export', authorize(...REPORT_ROLES), validate({ query: reportQuery }), extras.reportCsv);

// Admin accounts — super admins only
const roleEnum = z.enum(['SUPER_ADMIN', 'ADMIN', 'STAFF', 'VIEWER']);
router.get('/users', authorize(ROLES.SUPER_ADMIN), extras.listUsers);
router.post(
  '/users',
  authorize(ROLES.SUPER_ADMIN),
  validate({
    body: z
      .object({
        username: z.string().trim().regex(/^[A-Za-z0-9_.-]{3,50}$/, 'Username: 3–50 letters, digits, dot, dash or underscore'),
        email: z.string().trim().toLowerCase().email('Enter a valid email').max(255),
        role: roleEnum,
      })
      .strict(),
  }),
  extras.createUser,
);
router.patch(
  '/users/:id',
  authorize(ROLES.SUPER_ADMIN),
  validate({
    params: uuidParam,
    body: z
      .object({
        role: roleEnum.optional(),
        isActive: z.boolean().optional(),
        homeDivision: z.union([z.string().trim().max(120), z.null()]).optional().transform((v) => (v === undefined ? undefined : v || null)),
      })
      .strict(),
  }),
  extras.updateUser,
);
router.post('/users/:id/reset-password', authorize(ROLES.SUPER_ADMIN), validate({ params: uuidParam }), extras.resetUserPassword);
router.post('/users/:id/reset-2fa', authorize(ROLES.SUPER_ADMIN), validate({ params: uuidParam }), extras.resetUserTwoFactor);

// Audit logs — super admins only
router.get(
  '/audit-logs',
  authorize(ROLES.SUPER_ADMIN),
  validate({
    query: z.object({
      ...pagination,
      action: z.string().trim().max(80).optional(),
      entityType: z.string().trim().max(50).optional(),
      adminId: z.string().uuid().optional(),
    }),
  }),
  dashboard.auditLogs,
);

module.exports = router;
