const HttpError = require('../utils/httpError');
const { safeEqual } = require('../utils/crypto');
const { COOKIES } = require('../config/constants');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Double-submit CSRF check for cookie-authenticated admin requests.
 * Login sets a readable `rly_csrf` cookie; the frontend echoes it in X-CSRF-Token.
 * Combined with SameSite=Strict auth cookies and a strict CORS origin.
 */
function csrfProtection(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  const cookieToken = req.cookies?.[COOKIES.CSRF];
  const headerToken = req.get('x-csrf-token');
  if (!cookieToken || !headerToken || !safeEqual(cookieToken, headerToken)) {
    return next(new HttpError(403, 'Invalid or missing CSRF token'));
  }
  next();
}

module.exports = csrfProtection;
