const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const env = require('../config/env');
const HttpError = require('../utils/httpError');
const { JWT } = require('../config/constants');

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

  const updated = await prisma.admin.update({
    where: { id: admin.id },
    data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
  return { admin: publicAdmin(updated), token: signAdminToken(updated) };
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
  await prisma.admin.update({
    where: { id: adminId },
    data: { passwordHash: await hashPassword(newPassword), tokenVersion: { increment: 1 } },
  });
}

function publicAdmin(a) {
  return { id: a.id, username: a.username, email: a.email, role: a.role, lastLoginAt: a.lastLoginAt ?? null };
}

module.exports = { login, logout, changePassword, hashPassword, publicAdmin };
