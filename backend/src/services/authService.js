const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const env = require('../config/env');
const HttpError = require('../utils/httpError');
const { JWT } = require('../config/constants');
const { authenticator } = require('otplib');
const QRCode = require('qrcode');
const { encrypt, decrypt } = require('../utils/crypto');

// Accept the previous/next 30-second code too (clock drift).
authenticator.options = { window: 1 };
const TOTP_ISSUER = 'SCoR Landline Directory';

const BCRYPT_ROUNDS = 12;
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
// Used to keep timing similar when the account does not exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

const hashPassword = (plain) => bcrypt.hash(plain, BCRYPT_ROUNDS);

function signAdminToken(admin) {
  return jwt.sign({ sub: admin.id, role: admin.role, tv: admin.tokenVersion }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN_MINUTES * 60,
    issuer: JWT.ISSUER,
    audience: JWT.ADMIN_AUDIENCE,
  });
}

async function login(identifier, password) {
  const id = identifier.trim();
  const admin = await prisma.admin.findFirst({
    where: { OR: [{ username: id }, { email: id.toLowerCase() }] },
  });

  const invalid = new HttpError(401, 'Invalid username/email or password');

  if (!admin) {
    await bcrypt.compare(password, DUMMY_HASH);
    throw invalid;
  }
  if (!admin.isActive) {
    await bcrypt.compare(password, DUMMY_HASH);
    throw invalid;
  }
  if (admin.lockedUntil && admin.lockedUntil > new Date()) {
    const mins = Math.ceil((admin.lockedUntil - Date.now()) / 60000);
    throw new HttpError(423, `Account temporarily locked after repeated failed attempts. Try again in ${mins} minute(s).`);
  }

  const ok = await bcrypt.compare(password, admin.passwordHash);
  if (!ok) {
    const attempts = admin.failedLoginAttempts + 1;
    await prisma.admin.update({
      where: { id: admin.id },
      data: {
        failedLoginAttempts: attempts >= MAX_FAILED_LOGINS ? 0 : attempts,
        lockedUntil: attempts >= MAX_FAILED_LOGINS ? new Date(Date.now() + LOCK_MINUTES * 60000) : admin.lockedUntil,
      },
    });
    throw invalid;
  }

  if (admin.totpEnabled) {
    // Password OK — now ask for the authenticator code. No session cookie yet.
    const challenge = jwt.sign({ sub: admin.id, tv: admin.tokenVersion }, env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: 5 * 60,
      issuer: JWT.ISSUER,
      audience: JWT.TWO_FACTOR_AUDIENCE,
    });
    return { requires2fa: true, challenge };
  }

  return completeLogin(admin);
}

async function completeLogin(admin) {
  const updated = await prisma.admin.update({
    where: { id: admin.id },
    data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
  return { admin: publicAdmin(updated), token: signAdminToken(updated) };
}

/** Second step of login for accounts with two-step verification. */
async function verifyTwoFactorLogin(challenge, code) {
  let payload;
  try {
    payload = jwt.verify(challenge, env.JWT_SECRET, { algorithms: ['HS256'], issuer: JWT.ISSUER, audience: JWT.TWO_FACTOR_AUDIENCE });
  } catch {
    throw new HttpError(401, 'Sign-in step expired. Please enter your password again.');
  }
  const admin = await prisma.admin.findUnique({ where: { id: payload.sub } });
  if (!admin || !admin.isActive || !admin.totpEnabled || !admin.totpSecret || admin.tokenVersion !== payload.tv) {
    throw new HttpError(401, 'Sign-in step expired. Please enter your password again.');
  }
  if (admin.lockedUntil && admin.lockedUntil > new Date()) {
    throw new HttpError(423, 'Account temporarily locked after repeated failed attempts.');
  }
  if (!authenticator.check(code, decrypt(admin.totpSecret))) {
    const attempts = admin.failedLoginAttempts + 1;
    await prisma.admin.update({
      where: { id: admin.id },
      data: {
        failedLoginAttempts: attempts >= MAX_FAILED_LOGINS ? 0 : attempts,
        lockedUntil: attempts >= MAX_FAILED_LOGINS ? new Date(Date.now() + LOCK_MINUTES * 60000) : admin.lockedUntil,
      },
    });
    throw new HttpError(401, 'Incorrect authentication code');
  }
  return completeLogin(admin);
}

/** Step 1 of turning on 2FA: create a secret and QR code. Not active until confirmed. */
async function setupTwoFactor(adminId) {
  const admin = await prisma.admin.findUnique({ where: { id: adminId } });
  if (admin.totpEnabled) throw new HttpError(400, 'Two-step login is already on');
  const secret = authenticator.generateSecret();
  await prisma.admin.update({ where: { id: adminId }, data: { totpSecret: encrypt(secret) } });
  const otpauthUrl = authenticator.keyuri(admin.username, TOTP_ISSUER, secret);
  return { otpauthUrl, secret, qrDataUrl: await QRCode.toDataURL(otpauthUrl, { margin: 1, width: 220 }) };
}

/** Step 2: confirm a code from the app, then switch 2FA on. */
async function enableTwoFactor(adminId, code) {
  const admin = await prisma.admin.findUnique({ where: { id: adminId } });
  if (admin.totpEnabled) throw new HttpError(400, 'Two-step login is already on');
  if (!admin.totpSecret) throw new HttpError(400, 'Start the setup first');
  if (!authenticator.check(code, decrypt(admin.totpSecret))) throw new HttpError(400, 'That code is not correct. Try the newest code in your app.');
  await prisma.admin.update({ where: { id: adminId }, data: { totpEnabled: true } });
}

async function disableTwoFactor(adminId, password, code) {
  const admin = await prisma.admin.findUnique({ where: { id: adminId } });
  if (!admin.totpEnabled) throw new HttpError(400, 'Two-step login is not on');
  if (!(await bcrypt.compare(password, admin.passwordHash))) throw new HttpError(400, 'Password is incorrect');
  if (!authenticator.check(code, decrypt(admin.totpSecret))) throw new HttpError(400, 'Authentication code is incorrect');
  await prisma.admin.update({ where: { id: adminId }, data: { totpEnabled: false, totpSecret: null } });
}

/** Invalidates every session of this admin by bumping tokenVersion. */
async function logout(adminId) {
  await prisma.admin.update({ where: { id: adminId }, data: { tokenVersion: { increment: 1 } } });
}

async function changePassword(adminId, currentPassword, newPassword) {
  const admin = await prisma.admin.findUnique({ where: { id: adminId } });
  if (!admin || !(await bcrypt.compare(currentPassword, admin.passwordHash))) {
    throw new HttpError(400, 'Current password is incorrect');
  }
  if (await bcrypt.compare(newPassword, admin.passwordHash)) {
    throw new HttpError(400, 'The new password must be different from the current one');
  }
  await prisma.admin.update({
    where: { id: adminId },
    data: { passwordHash: await hashPassword(newPassword), mustChangePassword: false, tokenVersion: { increment: 1 } },
  });
}

function publicAdmin(a) {
  return {
    id: a.id,
    username: a.username,
    email: a.email,
    role: a.role,
    lastLoginAt: a.lastLoginAt ?? null,
    totpEnabled: Boolean(a.totpEnabled),
    mustChangePassword: Boolean(a.mustChangePassword),
  };
}

module.exports = {
  login,
  verifyTwoFactorLogin,
  setupTwoFactor,
  enableTwoFactor,
  disableTwoFactor,
  logout,
  changePassword,
  hashPassword,
  publicAdmin,
};
