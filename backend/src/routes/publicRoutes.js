const { Router } = require('express');
const validate = require('../middleware/validate');
const { attachmentUpload } = require('../middleware/upload');
const limiters = require('../middleware/rateLimiters');
const search = require('../controllers/searchController');
const complaints = require('../controllers/publicComplaintController');
const { searchQuery, suggestQuery } = require('../validators/searchValidators');
const { getPublicStats } = require('../services/dashboardService');
const { createComplaintSchema, requestOtpSchema, verifyOtpSchema } = require('../validators/complaintValidators');

const router = Router();

// Landline search (proxied to the internal Python search service)
router.get('/search', limiters.searchLimiter, validate({ query: searchQuery }), search.search);
router.get('/search/suggest', limiters.searchLimiter, validate({ query: suggestQuery }), search.suggest);

// Public aggregate statistics (home page)
router.get('/stats', limiters.searchLimiter, async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  res.json(await getPublicStats());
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

// Complaint tracking (complaint ID + registered mobile + OTP)
router.post('/track/request-otp', limiters.otpRequestLimiter, validate({ body: requestOtpSchema }), complaints.requestOtp);
router.post('/track/verify', limiters.otpVerifyLimiter, validate({ body: verifyOtpSchema }), complaints.verifyOtp);
router.get('/track/complaint', complaints.getTrackedComplaint);
router.post('/track/end', complaints.endTracking);

module.exports = router;
