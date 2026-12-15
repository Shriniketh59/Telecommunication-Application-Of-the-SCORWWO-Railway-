const { rateLimit } = require('express-rate-limit');

const make = (windowMinutes, limit, message) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: message },
  });

const isTest = process.env.NODE_ENV === 'test';
const scale = (n) => (isTest ? n * 100 : n);

module.exports = {
  // Whole API — coarse protection.
  globalLimiter: make(15, scale(1000), 'Too many requests. Please try again later.'),
  searchLimiter: make(1, scale(120), 'Too many searches. Please slow down.'),
  loginLimiter: make(15, scale(10), 'Too many login attempts. Please try again in 15 minutes.'),
  complaintLimiter: make(60, scale(10), 'Too many complaints submitted. Please try again later.'),
  // Chat and PDF have their own counters so they never use up someone's complaint allowance.
  messageLimiter: make(60, scale(30), 'Too many messages. Please try again later.'),
  pdfLimiter: make(60, scale(20), 'Too many downloads. Please try again later.'),
  trackLimiter: make(15, scale(20), 'Too many tracking attempts. Please try again in 15 minutes.'),
  otpRequestLimiter: make(15, scale(5), 'Too many OTP requests. Please try again in 15 minutes.'),
  otpVerifyLimiter: make(15, scale(15), 'Too many verification attempts. Please try again later.'),
};
