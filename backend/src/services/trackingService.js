const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const env = require('../config/env');
const HttpError = require('../utils/httpError');
const { hmac, safeEqual, generateOtp } = require('../utils/crypto');
const { sendOtp } = require('./smsService');
const { JWT, COMPLAINT_CATEGORIES } = require('../config/constants');

// Same answer whether or not the complaint/mobile pair exists (anti-enumeration).
const GENERIC_OTP_MESSAGE =
  'If the complaint ID and mobile number match our records, an OTP has been sent to the registered mobile number.';
const INVALID_OTP = 'Invalid or expired OTP. Please check the code or request a new one.';

const mobileHash = (mobile) => hmac(`mobile:${mobile}`);
const otpHash = (complaintId, otp) => hmac(`otp:${complaintId}:${otp}`);

async function findMatchingComplaint(complaintNumber, mobile) {
  const complaint = await prisma.complaint.findUnique({
    where: { complaintNumber },
    select: { id: true, complaintNumber: true, mobileNumberHash: true },
  });
  const hash = mobileHash(mobile);
  // Compare even when the complaint does not exist so timing does not leak existence.
  const matches = safeEqual(complaint?.mobileNumberHash ?? '0'.repeat(64), hash) && Boolean(complaint);
  return matches ? { complaint, hash } : null;
}

async function requestOtp({ complaintNumber, mobileNumber }) {
  const match = await findMatchingComplaint(complaintNumber, mobileNumber);
  if (!match) return { message: GENERIC_OTP_MESSAGE };

  const windowStart = new Date(Date.now() - env.OTP_WINDOW_MINUTES * 60 * 1000);
  const recent = await prisma.otpVerification.count({
    where: { complaintId: match.complaint.id, createdAt: { gte: windowStart } },
  });
  if (recent >= env.OTP_MAX_PER_WINDOW) {
    // Only reachable with the correct ID + mobile pair, so this reveals nothing new.
    throw new HttpError(429, `Too many OTP requests for this complaint. Try again in ${env.OTP_WINDOW_MINUTES} minutes.`);
  }

  const otp = generateOtp();
  // A new OTP supersedes any older unused ones.
  await prisma.$transaction([
    prisma.otpVerification.updateMany({
      where: { complaintId: match.complaint.id, verifiedAt: null, expiresAt: { gt: new Date() } },
      data: { expiresAt: new Date() },
    }),
    prisma.otpVerification.create({
      data: {
        complaintId: match.complaint.id,
        mobileNumberHash: match.hash,
        otpHash: otpHash(match.complaint.id, otp),
        expiresAt: new Date(Date.now() + env.OTP_TTL_SECONDS * 1000),
      },
    }),
  ]);

  try {
    await sendOtp(mobileNumber, otp, complaintNumber);
  } catch (err) {
    console.error('[otp] delivery failed:', err.message);
    throw new HttpError(502, 'Could not send the OTP right now. Please try again later.');
  }
  return { message: GENERIC_OTP_MESSAGE };
}

async function verifyOtp({ complaintNumber, mobileNumber, otp }) {
  const match = await findMatchingComplaint(complaintNumber, mobileNumber);
  if (!match) throw new HttpError(400, INVALID_OTP);

  const record = await prisma.otpVerification.findFirst({
    where: {
      complaintId: match.complaint.id,
      mobileNumberHash: match.hash,
      verifiedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });
  if (!record) throw new HttpError(400, INVALID_OTP);

  if (record.attempts >= env.OTP_MAX_ATTEMPTS) {
    throw new HttpError(429, 'Too many incorrect attempts. Please request a new OTP.');
  }

  if (!safeEqual(record.otpHash, otpHash(match.complaint.id, otp))) {
    const { attempts } = await prisma.otpVerification.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
      select: { attempts: true },
    });
    if (attempts >= env.OTP_MAX_ATTEMPTS) {
      await prisma.otpVerification.update({ where: { id: record.id }, data: { expiresAt: new Date() } });
      throw new HttpError(429, 'Too many incorrect attempts. Please request a new OTP.');
    }
    throw new HttpError(400, `${INVALID_OTP} ${env.OTP_MAX_ATTEMPTS - attempts} attempt(s) left.`);
  }

  // Single use.
  const consumed = await prisma.otpVerification.updateMany({
    where: { id: record.id, verifiedAt: null },
    data: { verifiedAt: new Date() },
  });
  if (consumed.count !== 1) throw new HttpError(400, INVALID_OTP);

  return { token: signTrackingToken(match.complaint.id), complaint: await getPublicComplaint(match.complaint.id) };
}

const signTrackingToken = (complaintId) =>
  jwt.sign({ sub: complaintId }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.TRACKING_SESSION_MINUTES * 60,
    issuer: JWT.ISSUER,
    audience: JWT.TRACK_AUDIENCE,
  });

/**
 * Website tracking: landline number + the mobile number used for the complaint, no OTP.
 * Opens the newest complaint, or `complaintNumber` when the citizen picks another one.
 */
async function lookup({ landlineNumber, mobileNumber, complaintNumber }) {
  const complaints = await prisma.complaint.findMany({
    where: { mobileNumberHash: mobileHash(mobileNumber), landline: { landlineNumber } },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: { id: true, complaintNumber: true, status: true, createdAt: true },
  });
  const chosen = complaintNumber ? complaints.find((c) => c.complaintNumber === complaintNumber) : complaints[0];
  // One answer for every mismatch, so it never says which of the two numbers was right.
  if (!chosen) throw new HttpError(404, 'No complaint found for this landline and mobile number. Please check both numbers.');
  return {
    token: signTrackingToken(chosen.id),
    complaint: await getPublicComplaint(chosen.id),
    complaints: complaints.map(({ id, ...c }) => c),
  };
}

function verifyTrackingToken(token) {
  if (!token) throw new HttpError(401, 'Verification required');
  try {
    return jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: JWT.ISSUER,
      audience: JWT.TRACK_AUDIENCE,
    }).sub;
  } catch {
    throw new HttpError(401, 'Your session has expired. Please track the complaint again.');
  }
}

/** Citizen-facing view. No internal remarks, no admin identities, no mobile number. */
async function getPublicComplaint(complaintId) {
  const c = await prisma.complaint.findUnique({
    where: { id: complaintId },
    include: {
      landline: {
        select: { landlineNumber: true, officeName: true, railwayDivision: true, location: true, section: true, latitude: true, longitude: true },
      },
      history: { orderBy: { createdAt: 'asc' }, select: { newStatus: true, publicRemarks: true, createdAt: true } },
      feedback: { select: { rating: true, comment: true, createdAt: true } },
    },
  });
  if (!c) throw new HttpError(404, 'Complaint not found');

  const latestRemark = [...c.history].reverse().find((h) => h.publicRemarks)?.publicRemarks ?? null;
  return {
    complaintNumber: c.complaintNumber,
    landlineNumber: c.landline.landlineNumber,
    officeName: c.landline.officeName,
    railwayDivision: c.landline.railwayDivision,
    officeLocation: c.landline.section ? `${c.landline.location} — ${c.landline.section}` : c.landline.location,
    coordinates: c.landline.latitude != null && c.landline.longitude != null ? { lat: c.landline.latitude, lng: c.landline.longitude } : null,
    feedback: c.feedback,
    canGiveFeedback: !c.feedback && ['RESOLVED', 'CLOSED'].includes(c.status),
    complaintCategory: c.complaintCategory,
    complaintCategoryLabel: COMPLAINT_CATEGORIES[c.complaintCategory],
    description: c.description,
    status: c.status,
    rejectionReason: c.status === 'REJECTED' ? c.rejectionReason : null,
    latestRemarks: c.resolutionRemarks ?? latestRemark,
    mobileMasked: `******${c.mobileLast4}`,
    submittedAt: c.createdAt,
    updatedAt: c.updatedAt,
    timeline: c.history.map((h) => ({ status: h.newStatus, remarks: h.publicRemarks, at: h.createdAt })),
  };
}

/** One rating per complaint, only after it is resolved or closed. */
async function submitFeedback(complaintId, { rating, comment }) {
  const c = await prisma.complaint.findUnique({ where: { id: complaintId }, select: { status: true, feedback: { select: { id: true } } } });
  if (!c) throw new HttpError(404, 'Complaint not found');
  if (!['RESOLVED', 'CLOSED'].includes(c.status)) throw new HttpError(400, 'Feedback can be given once the complaint is resolved.');
  if (c.feedback) throw new HttpError(409, 'Feedback has already been submitted for this complaint.');
  await prisma.complaintFeedback.create({ data: { complaintId, rating, comment: comment || null } });
  return getPublicComplaint(complaintId);
}

module.exports = { lookup, requestOtp, verifyOtp, verifyTrackingToken, getPublicComplaint, submitFeedback, GENERIC_OTP_MESSAGE };
