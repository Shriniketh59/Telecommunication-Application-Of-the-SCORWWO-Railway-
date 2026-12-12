const { Router } = require('express');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const csrfProtection = require('../middleware/csrf');
const { loginLimiter } = require('../middleware/rateLimiters');
const auth = require('../controllers/authController');
const v = require('../validators/authValidators');

const router = Router();

// Admin accounts are never self-registered: there is no sign-up route.
router.post('/login', loginLimiter, validate({ body: v.loginSchema }), auth.login);
router.post('/login/2fa', loginLimiter, validate({ body: v.twoFactorLoginSchema }), auth.loginTwoFactor);
router.post('/logout', authenticate, csrfProtection, auth.logout);
router.get('/me', authenticate, auth.me);
// Your own recent sign-ins and security changes (helps spot logins you did not make).
router.get('/activity', authenticate, async (req, res) => {
  const items = await require('../config/prisma').auditLog.findMany({
    where: { adminId: req.admin.id, action: { startsWith: 'AUTH_' } },
    orderBy: { createdAt: 'desc' },
    take: 15,
    select: { id: true, action: true, ipAddress: true, userAgent: true, createdAt: true },
  });
  res.json({ items });
});
router.post('/change-password', authenticate, csrfProtection, validate({ body: v.changePasswordSchema }), auth.changePassword);
router.post('/2fa/setup', authenticate, csrfProtection, auth.setupTwoFactor);
router.post('/2fa/enable', authenticate, csrfProtection, validate({ body: v.twoFactorCodeSchema }), auth.enableTwoFactor);
router.post('/2fa/disable', authenticate, csrfProtection, validate({ body: v.twoFactorDisableSchema }), auth.disableTwoFactor);

module.exports = router;
