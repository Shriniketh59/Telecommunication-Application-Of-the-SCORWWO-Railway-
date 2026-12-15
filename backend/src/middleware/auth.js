const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../config/prisma');
const HttpError = require('../utils/httpError');
const { COOKIES, JWT } = require('../config/constants');

/** Verifies the admin JWT from the HTTP-only cookie and loads the admin. */
async function authenticate(req, _res, next) {
  const token = req.cookies?.[COOKIES.ADMIN];
  if (!token) throw new HttpError(401, 'Authentication required');

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: JWT.ISSUER,
      audience: JWT.ADMIN_AUDIENCE,
    });
  } catch {
    throw new HttpError(401, 'Session expired or invalid. Please sign in again.');
  }

  const admin = await prisma.admin.findUnique({
    where: { id: payload.sub },
    select: { id: true, username: true, email: true, role: true, isActive: true, tokenVersion: true, mustChangePassword: true },
  });
  // tokenVersion changes on logout, so old tokens stop working.
  if (!admin || !admin.isActive || admin.tokenVersion !== payload.tv) {
    throw new HttpError(401, 'Session expired or invalid. Please sign in again.');
  }

  req.admin = { id: admin.id, username: admin.username, email: admin.email, role: admin.role, mustChangePassword: admin.mustChangePassword };
  next();
}

/** Role-based access control. Must run after authenticate. */
function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.admin) return next(new HttpError(401, 'Authentication required'));
    if (!roles.includes(req.admin.role)) {
      return next(new HttpError(403, 'You do not have permission to perform this action'));
    }
    next();
  };
}

module.exports = { authenticate, authorize };
