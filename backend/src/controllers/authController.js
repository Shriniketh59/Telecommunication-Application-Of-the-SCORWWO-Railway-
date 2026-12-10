const env = require('../config/env');
const authService = require('../services/authService');
const prisma = require('../config/prisma');
const { logAudit } = require('../services/auditService');
const { randomToken } = require('../utils/crypto');
const { COOKIES } = require('../config/constants');

const baseCookie = () => ({
  secure: env.cookieSecure,
  sameSite: 'strict',
  path: '/',
  maxAge: env.JWT_EXPIRES_IN_MINUTES * 60 * 1000,
});

async function login(req, res) {
  const { identifier, password } = req.validated.body;
  try {
    const { admin, token } = await authService.login(identifier, password);
    res.cookie(COOKIES.ADMIN, token, { ...baseCookie(), httpOnly: true });
    // Readable by the frontend so it can echo it in X-CSRF-Token.
    res.cookie(COOKIES.CSRF, randomToken(24), { ...baseCookie(), httpOnly: false });
    req.admin = admin;
    await logAudit(req, { action: 'AUTH_LOGIN', entityType: 'Admin', entityId: admin.id });
    res.json({ admin, expiresInMinutes: env.JWT_EXPIRES_IN_MINUTES });
  } catch (err) {
    await logAudit(req, {
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'Admin',
      details: { identifier: identifier.slice(0, 100), reason: err.message },
    });
    throw err;
  }
}

async function logout(req, res) {
  await authService.logout(req.admin.id);
  await logAudit(req, { action: 'AUTH_LOGOUT', entityType: 'Admin', entityId: req.admin.id });
  clearAuthCookies(res);
  res.json({ message: 'Signed out' });
}

function clearAuthCookies(res) {
  const opts = { secure: env.cookieSecure, sameSite: 'strict', path: '/' };
  res.clearCookie(COOKIES.ADMIN, { ...opts, httpOnly: true });
  res.clearCookie(COOKIES.CSRF, opts);
}

async function me(req, res) {
  const admin = await prisma.admin.findUnique({ where: { id: req.admin.id } });
  res.json({ admin: authService.publicAdmin(admin) });
}

async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.validated.body;
  await authService.changePassword(req.admin.id, currentPassword, newPassword);
  await logAudit(req, { action: 'AUTH_PASSWORD_CHANGED', entityType: 'Admin', entityId: req.admin.id });
  clearAuthCookies(res);
  res.json({ message: 'Password changed. Please sign in again.' });
}

module.exports = { login, logout, me, changePassword };
