const { Router } = require('express');
const { z } = require('zod');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const csrfProtection = require('../middleware/csrf');
const { importUpload } = require('../middleware/upload');
const { ROLES, WRITE_ROLES } = require('../config/constants');
const { uuidParam, pagination } = require('../validators/common');
const landline = require('../controllers/landlineController');
const complaint = require('../controllers/adminComplaintController');
const dashboard = require('../controllers/dashboardController');
const lv = require('../validators/landlineValidators');
const cv = require('../validators/complaintValidators');

const router = Router();
const ALL = Object.values(ROLES);

// Every admin route: valid session + CSRF token on state-changing requests.
router.use(authenticate, csrfProtection);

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
router.get('/complaints/export', authorize(...ALL), validate({ query: cv.listComplaintsQuery }), complaint.exportCsv);
router.get('/complaints/:id', authorize(...ALL), validate({ params: uuidParam }), complaint.get);
router.patch(
  '/complaints/:id',
  authorize(...WRITE_ROLES),
  validate({ params: uuidParam, body: cv.updateComplaintSchema }),
  complaint.update,
);
router.get(
  '/complaints/:id/attachment',
  authorize(...WRITE_ROLES),
  validate({ params: uuidParam }),
  complaint.downloadAttachment,
);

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
