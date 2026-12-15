const env = require('../config/env');
const complaintService = require('../services/complaintService');
const { complaintPdf, sendPdf } = require('../services/pdfService');
const trackingService = require('../services/trackingService');
const { COMPLAINT_CATEGORIES, COOKIES } = require('../config/constants');

async function createComplaint(req, res) {
  const result = await complaintService.createComplaint(req.validated.body, req.file);
  res.status(201).json({
    message: 'Your complaint has been registered.',
    complaint: result,
  });
}

function getMeta(_req, res) {
  res.json({
    categories: Object.entries(COMPLAINT_CATEGORIES).map(([value, label]) => ({ value, label })),
    attachments: {
      enabled: env.ENABLE_ATTACHMENTS,
      maxMb: env.MAX_UPLOAD_MB,
      types: ['image/jpeg', 'image/png', 'application/pdf'],
    },
  });
}

async function requestOtp(req, res) {
  const result = await trackingService.requestOtp(req.validated.body);
  res.json(result);
}

const trackCookie = () => ({
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: 'strict',
  path: '/api/track',
  maxAge: env.TRACKING_SESSION_MINUTES * 60 * 1000,
});

async function track(req, res) {
  const { token, ...result } = await trackingService.lookup(req.validated.body);
  res.cookie(COOKIES.TRACK, token, trackCookie());
  res.set('Cache-Control', 'no-store');
  res.json(result);
}

async function verifyOtp(req, res) {
  const { token, complaint } = await trackingService.verifyOtp(req.validated.body);
  res.cookie(COOKIES.TRACK, token, trackCookie());
  res.set('Cache-Control', 'no-store');
  res.json({ complaint });
}

/** Re-fetch the verified complaint (e.g. after a page refresh) using the short-lived cookie. */
async function getTrackedComplaint(req, res) {
  const complaintId = trackingService.verifyTrackingToken(req.cookies?.[COOKIES.TRACK]);
  const complaint = await trackingService.getPublicComplaint(complaintId);
  res.set('Cache-Control', 'no-store');
  res.json({ complaint });
}

async function downloadPdf(req, res) {
  const complaintId = trackingService.verifyTrackingToken(req.cookies?.[COOKIES.TRACK]);
  const complaint = await trackingService.getPublicComplaint(complaintId);
  sendPdf(res, `${complaint.complaintNumber}.pdf`, complaintPdf(complaint));
}

async function submitFeedback(req, res) {
  const complaintId = trackingService.verifyTrackingToken(req.cookies?.[COOKIES.TRACK]);
  const complaint = await trackingService.submitFeedback(complaintId, req.validated.body);
  res.status(201).json({ complaint, message: 'Thank you for your feedback.' });
}

function endTracking(_req, res) {
  const { maxAge, ...opts } = trackCookie();
  res.clearCookie(COOKIES.TRACK, opts);
  res.json({ message: 'Done' });
}

module.exports = { downloadPdf, track, createComplaint, getMeta, requestOtp, verifyOtp, getTrackedComplaint, endTracking, submitFeedback };
