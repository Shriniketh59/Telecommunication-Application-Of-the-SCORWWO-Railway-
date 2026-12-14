const crypto = require('crypto');
const prisma = require('../config/prisma');
const HttpError = require('../utils/httpError');
const { hashPassword } = require('./authService');

const publicFields = {
  id: true,
  username: true,
  email: true,
  role: true,
  isActive: true,
  totpEnabled: true,
  homeDivision: true,
  mustChangePassword: true,
  lastLoginAt: true,
  lockedUntil: true,
  createdAt: true,
};

/** Strong random temporary password that satisfies the password policy. */
function tempPassword() {
  const pick = (set) => set[crypto.randomInt(set.length)];
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const all = upper + lower + digits;
  const chars = [pick(upper), pick(lower), pick(digits), ...Array.from({ length: 11 }, () => pick(all))];
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

async function list() {
  const items = await prisma.admin.findMany({
    select: { ...publicFields, _count: { select: { assignedComplaints: true } } },
    orderBy: [{ isActive: 'desc' }, { role: 'asc' }, { username: 'asc' }],
  });
  return { items };
}

async function create({ username, email, role }) {
  const exists = await prisma.admin.findFirst({ where: { OR: [{ username }, { email }] }, select: { id: true } });
  if (exists) throw new HttpError(409, 'An account with this username or email already exists');
  const password = tempPassword();
  const admin = await prisma.admin.create({
    data: { username, email, role, passwordHash: await hashPassword(password), mustChangePassword: true },
    select: publicFields,
  });
  return { admin, temporaryPassword: password };
}

async function update(actorId, id, { role, isActive, homeDivision }) {
  const target = await prisma.admin.findUnique({ where: { id } });
  if (!target) throw new HttpError(404, 'Account not found');
  if (id === actorId && (role !== undefined || isActive === false)) {
    throw new HttpError(400, 'You cannot change your own role or deactivate yourself');
  }
  if (target.role === 'SUPER_ADMIN' && (role && role !== 'SUPER_ADMIN' || isActive === false)) {
    const supers = await prisma.admin.count({ where: { role: 'SUPER_ADMIN', isActive: true } });
    if (supers <= 1) throw new HttpError(400, 'At least one active super admin must remain');
  }
  const admin = await prisma.admin.update({
    where: { id },
    data: {
      ...(role !== undefined ? { role } : {}),
      ...(isActive !== undefined ? { isActive } : {}),
      ...(homeDivision !== undefined ? { homeDivision } : {}),
      // Role or access changes end existing sessions (a division change does not).
      ...(role !== undefined || isActive !== undefined ? { tokenVersion: { increment: 1 } } : {}),
      // Deactivated staff should not keep complaints.
      ...(isActive === false ? { assignedComplaints: { set: [] } } : {}),
    },
    select: publicFields,
  });
  return { before: target, admin };
}

async function resetPassword(actorId, id) {
  if (id === actorId) throw new HttpError(400, 'Use “Change password” on your profile to change your own password');
  const target = await prisma.admin.findUnique({ where: { id }, select: { id: true } });
  if (!target) throw new HttpError(404, 'Account not found');
  const password = tempPassword();
  await prisma.admin.update({
    where: { id },
    data: {
      passwordHash: await hashPassword(password),
      mustChangePassword: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      tokenVersion: { increment: 1 },
    },
  });
  return { temporaryPassword: password };
}

async function resetTwoFactor(actorId, id) {
  if (id === actorId) throw new HttpError(400, 'Turn off two-step login from your own profile');
  await prisma.admin.update({ where: { id }, data: { totpEnabled: false, totpSecret: null, tokenVersion: { increment: 1 } } });
}

module.exports = { list, create, update, resetPassword, resetTwoFactor, tempPassword };
