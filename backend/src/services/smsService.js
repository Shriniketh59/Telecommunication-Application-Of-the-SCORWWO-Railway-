const env = require('../config/env');
const { maskMobile } = require('../utils/normalize');

/**
 * OTP delivery.
 *  - console: development only; prints the OTP to the backend log.
 *  - webhook: POSTs { to, message } to SMS_WEBHOOK_URL (your SMS gateway / relay).
 */
async function sendOtp(mobile, otp, complaintNumber) {
  const minutes = Math.round(env.OTP_TTL_SECONDS / 60);
  const message = `Your OTP to view railway complaint ${complaintNumber} is ${otp}. Valid for ${minutes} minutes. Do not share it.`;

  if (env.OTP_DELIVERY === 'console') {
    console.log(`[otp] (console delivery) to ${maskMobile(mobile)} for ${complaintNumber}: ${otp}`);
    return;
  }

  const res = await fetch(env.SMS_WEBHOOK_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(env.SMS_WEBHOOK_TOKEN ? { Authorization: `Bearer ${env.SMS_WEBHOOK_TOKEN}` } : {}),
    },
    body: JSON.stringify({ to: `+91${mobile}`, message }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`SMS gateway responded ${res.status}`);
}

/** Sends a plain SMS through the configured channel (console in development). */
async function sendSms(mobile, message, tag) {
  if (env.OTP_DELIVERY === 'console') {
    console.log(`[sms] (console delivery) ${tag} to ${maskMobile(mobile)}: ${message}`);
    return;
  }
  const res = await fetch(env.SMS_WEBHOOK_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(env.SMS_WEBHOOK_TOKEN ? { Authorization: `Bearer ${env.SMS_WEBHOOK_TOKEN}` } : {}),
    },
    body: JSON.stringify({ to: `+91${mobile}`, message }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`SMS gateway responded ${res.status}`);
}

/** Tells the citizen their complaint status changed. No personal data beyond what they gave us. */
function sendStatusUpdate(mobile, complaintNumber, statusLabel, remarks) {
  const note = remarks ? ` ${remarks.slice(0, 120)}` : '';
  return sendSms(mobile, `Railway complaint ${complaintNumber} is now ${statusLabel}.${note} Track it online with your complaint ID.`, 'status');
}

module.exports = { sendOtp, sendSms, sendStatusUpdate };
