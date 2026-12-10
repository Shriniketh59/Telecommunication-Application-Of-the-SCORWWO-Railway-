const { Router } = require('express');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const csrfProtection = require('../middleware/csrf');
const { loginLimiter } = require('../middleware/rateLimiters');
const auth = require('../controllers/authController');
const { loginSchema, changePasswordSchema } = require('../validators/authValidators');

const router = Router();

// Admin accounts are never self-registered: there is no sign-up route.
router.post('/login', loginLimiter, validate({ body: loginSchema }), auth.login);
router.post('/logout', authenticate, csrfProtection, auth.logout);
router.get('/me', authenticate, auth.me);
router.post('/change-password', authenticate, csrfProtection, validate({ body: changePasswordSchema }), auth.changePassword);

module.exports = router;
