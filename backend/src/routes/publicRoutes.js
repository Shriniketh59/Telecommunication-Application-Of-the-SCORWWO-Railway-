const { Router } = require('express');
const validate = require('../middleware/validate');
const { attachmentUpload } = require('../middleware/upload');
const limiters = require('../middleware/rateLimiters');
const search = require('../controllers/searchController');
const complaints = require('../controllers/publicComplaintController');
const { searchQuery, suggestQuery } = require('../validators/searchValidators');
const { getPublicStats } = require('../services/dashboardService');
const noticeService = require('../services/noticeService');
const outageService = require('../services/outageService');
const complaintService = require('../services/complaintService');
const messageService = require('../services/messageService');
const { verifyTrackingToken } = require('../services/trackingService');
const { COOKIES } = require('../config/constants');
const { landlineNumber, text } = require('../validators/common');
const { directoryPdf, sendPdf } = require('../services/pdfService');
const directoryService = require('../services/directoryService');
const { publicListQuery } = require('../validators/noticeValidators');
const { feedbackSchema } = require('../validators/complaintValidators');
const { z } = require('zod');

const directoryQuery = z.object({
  division: z.string().trim().max(120).optional(),
  department: z.string().trim().max(120).optional(),
});
const { createComplaintSchema, trackSchema, requestOtpSchema, verifyOtpSchema } = require('../validators/complaintValidators');

const router = Router();

// Landline search (proxied to the internal Python search service)
router.get('/search', limiters.searchLimiter, validate({ query: searchQuery }), search.search);
router.get('/search/suggest', limiters.searchLimiter, validate({ query: suggestQuery }), search.suggest);

// Public aggregate statistics (home page)
router.get('/stats', limiters.searchLimiter, async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  res.json(await getPublicStats());
});

// Notices & news (published only)
router.get('/notices', validate({ query: publicListQuery }), async (req, res) => {
  res.json(await noticeService.listPublic(req.validated.query));
});
router.get('/notices/ticker', async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  res.json({ items: await noticeService.ticker() });
});
router.get('/notices/:id', validate({ params: z.object({ id: z.string().uuid('Invalid id') }) }), async (req, res) => {
  res.json({ notice: await noticeService.getPublic(req.validated.params.id) });
});

// Browse the public directory (list + map) and download it as PDF
router.get('/directory', limiters.searchLimiter, validate({ query: directoryQuery }), async (req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  res.json(await directoryService.listDirectory(req.validated.query));
});
router.get('/directory/pdf', limiters.pdfLimiter, validate({ query: directoryQuery }), async (req, res) => {
  const { items } = await directoryService.listDirectory(req.validated.query);
  sendPdf(res, `railway-landline-directory-${new Date().toISOString().slice(0, 10)}.pdf`, directoryPdf(items));
});

// Known outages (live) and the pre-filing check for duplicates / outages
router.get('/outages', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ items: await outageService.listActive() });
});
router.get('/complaints/check', limiters.searchLimiter, validate({ query: z.object({ landline: landlineNumber }) }), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await complaintService.checkLandline(req.validated.query.landline));
});

// Complaint registration
router.get('/complaints/meta', complaints.getMeta);
router.post(
  '/complaints',
  limiters.complaintLimiter,
  attachmentUpload.single('attachment'),
  validate({ body: createComplaintSchema }),
  complaints.createComplaint,
);

// Website tracking: landline number + registered mobile
router.post('/track', limiters.trackLimiter, validate({ body: trackSchema }), complaints.track);
// Mobile app tracking: complaint ID + registered mobile + OTP
router.post('/track/request-otp', limiters.otpRequestLimiter, validate({ body: requestOtpSchema }), complaints.requestOtp);
router.post('/track/verify', limiters.otpVerifyLimiter, validate({ body: verifyOtpSchema }), complaints.verifyOtp);
router.get('/track/complaint', complaints.getTrackedComplaint);
router.get('/track/complaint/pdf', limiters.pdfLimiter, complaints.downloadPdf);
router.post('/track/end', complaints.endTracking);
// Two-way chat on a verified complaint (tracking cookie required)
router.get('/track/messages', async (req, res) => {
  const complaintId = verifyTrackingToken(req.cookies?.[COOKIES.TRACK]);
  res.set('Cache-Control', 'no-store');
  res.json({ items: await messageService.listForCitizen(complaintId) });
});
router.post(
  '/track/messages',
  limiters.messageLimiter,
  attachmentUpload.single('attachment'),
  validate({ body: z.object({ body: text(1, 1000, 'Message') }) }),
  async (req, res) => {
    const complaintId = verifyTrackingToken(req.cookies?.[COOKIES.TRACK]);
    const message = await messageService.addCitizenMessage(complaintId, req.validated.body.body, req.file);
    res.status(201).json({ message });
  },
);
router.post('/track/feedback', limiters.otpVerifyLimiter, validate({ body: feedbackSchema }), complaints.submitFeedback);

module.exports = router;
