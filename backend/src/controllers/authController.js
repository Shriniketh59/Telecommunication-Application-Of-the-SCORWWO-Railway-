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

function startSession(res, token) {
  res.cookie(COOKIES.ADMIN, token, { ...baseCookie(), httpOnly: true });
  // Readable by the frontend so it can echo it in X-CSRF-Token.
  res.cookie(COOKIES.CSRF, randomToken(24), { ...baseCookie(), httpOnly: false });
}

async function login(req, res) {
  const { identifier, password } = req.validated.body;
  try {
    const result = await authService.login(identifier, password);
    if (result.requires2fa) {
      return res.json({ requires2fa: true, challenge: result.challenge });
    }
    startSession(res, result.token);
    req.admin = result.admin;
    await logAudit(req, { action: 'AUTH_LOGIN', entityType: 'Admin', entityId: result.admin.id });
    res.json({ admin: result.admin, expiresInMinutes: env.JWT_EXPIRES_IN_MINUTES });
  } catch (err) {
    await logAudit(req, {
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'Admin',
      details: { identifier: identifier.slice(0, 100), reason: err.message },
    });
    throw err;
  }
}

async function loginTwoFactor(req, res) {
  const { challenge, code } = req.validated.body;
  try {
    const { admin, token } = await authService.verifyTwoFactorLogin(challenge, code);
    startSession(res, token);
    req.admin = admin;
    await logAudit(req, { action: 'AUTH_LOGIN', entityType: 'Admin', entityId: admin.id, details: { twoFactor: true } });
    res.json({ admin, expiresInMinutes: env.JWT_EXPIRES_IN_MINUTES });
  } catch (err) {
    await logAudit(req, { action: 'AUTH_2FA_FAILED', entityType: 'Admin', details: { reason: err.message } });
    throw err;
  }
}

async function setupTwoFactor(req, res) {
  res.json(await authService.setupTwoFactor(req.admin.id));
}

async function enableTwoFactor(req, res) {
  await authService.enableTwoFactor(req.admin.id, req.validated.body.code);
  await logAudit(req, { action: 'AUTH_2FA_ENABLED', entityType: 'Admin', entityId: req.admin.id });
  res.json({ message: 'Two-step login is now on.' });
}

async function disableTwoFactor(req, res) {
  await authService.disableTwoFactor(req.admin.id, req.validated.body.password, req.validated.body.code);
  await logAudit(req, { action: 'AUTH_2FA_DISABLED', entityType: 'Admin', entityId: req.admin.id });
  res.json({ message: 'Two-step login is now off.' });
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

module.exports = { login, loginTwoFactor, setupTwoFactor, enableTwoFactor, disableTwoFactor, logout, me, changePassword };
