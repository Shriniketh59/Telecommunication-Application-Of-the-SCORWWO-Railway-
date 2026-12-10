const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const prisma = require('../config/prisma');
const env = require('../config/env');
const HttpError = require('../utils/httpError');
const { encrypt, decrypt, hmac } = require('../utils/crypto');
const { maskMobile, normalizeLandline } = require('../utils/normalize');
const { STATUS_TRANSITIONS, ROLES } = require('../config/constants');
const { sniffMatches, ATTACHMENT_TYPES } = require('../middleware/upload');
const { notifyNewComplaint } = require('./notificationService');

const attachmentDir = () => path.join(env.uploadDirAbsolute, 'complaints');

/** Atomically allocates the next RLY-CMP-YYYY-NNNN number. */
async function nextComplaintNumber(tx, year) {
  const rows = await tx.$queryRaw`
    INSERT INTO complaint_sequences (year, last_value) VALUES (${year}, 1)
    ON CONFLICT (year) DO UPDATE SET last_value = complaint_sequences.last_value + 1
    RETURNING last_value`;
  const seq = Number(rows[0].last_value);
  return `RLY-CMP-${year}-${String(seq).padStart(4, '0')}`;
}

async function saveAttachment(file) {
  if (!file) return null;
  if (!sniffMatches(file.buffer, file.mimetype)) {
    throw new HttpError(400, 'The attachment content does not match its file type');
  }
  await fs.mkdir(attachmentDir(), { recursive: true });
  // Random server-side name; the user's filename is only kept as metadata.
  const storedName = `${crypto.randomUUID()}.${ATTACHMENT_TYPES[file.mimetype]}`;
  await fs.writeFile(path.join(attachmentDir(), storedName), file.buffer, { flag: 'wx' });
  const safeOriginal = path.basename(file.originalname).replace(/[^\w.\- ]/g, '_').slice(0, 200);
  return { attachmentPath: storedName, attachmentName: safeOriginal, attachmentMime: file.mimetype, attachmentSize: file.size };
}

async function createComplaint({ landlineNumber, mobileNumber, complaintCategory, description }, file) {
  const landline = await prisma.landline.findUnique({ where: { landlineNumber }, select: { id: true, landlineNumber: true } });
  if (!landline) {
    throw new HttpError(404, 'This landline number is not in the railway directory. Please check the number and try again.');
  }

  const attachment = await saveAttachment(file);
  const year = new Date().getFullYear();

  try {
    const complaint = await prisma.$transaction(async (tx) => {
      const complaintNumber = await nextComplaintNumber(tx, year);
      const created = await tx.complaint.create({
        data: {
          complaintNumber,
          landlineId: landline.id,
          mobileNumber: encrypt(mobileNumber),
          mobileNumberHash: hmac(`mobile:${mobileNumber}`),
          mobileLast4: mobileNumber.slice(-4),
          complaintCategory,
          description,
          status: 'SUBMITTED',
          ...(attachment ?? {}),
        },
      });
      await tx.complaintHistory.create({
        data: {
          complaintId: created.id,
          previousStatus: null,
          newStatus: 'SUBMITTED',
          publicRemarks: 'Complaint registered.',
        },
      });
      return created;
    });

    await notifyNewComplaint(complaint, landline.landlineNumber).catch((err) =>
      console.error('[notify] failed to create admin notification', err),
    );

    return {
      complaintNumber: complaint.complaintNumber,
      status: complaint.status,
      createdAt: complaint.createdAt,
      landlineNumber: landline.landlineNumber,
    };
  } catch (err) {
    if (attachment) await fs.unlink(path.join(attachmentDir(), attachment.attachmentPath)).catch(() => {});
    throw err;
  }
}

// ---------- Admin side ----------

function adminView(c, role) {
  let mobile = null;
  if (role !== ROLES.VIEWER) {
    try {
      mobile = decrypt(c.mobileNumber);
    } catch {
      mobile = null;
    }
  }
  return {
    id: c.id,
    complaintNumber: c.complaintNumber,
    landline: c.landline,
    mobileNumber: mobile ?? `******${c.mobileLast4}`,
    mobileMasked: maskMobile(c.mobileLast4),
    complaintCategory: c.complaintCategory,
    description: c.description,
    status: c.status,
    adminRemarks: c.adminRemarks,
    resolutionRemarks: c.resolutionRemarks,
    rejectionReason: c.rejectionReason,
    attachment: c.attachmentPath
      ? { name: c.attachmentName, mime: c.attachmentMime, size: c.attachmentSize }
      : null,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    ...(c.history
      ? {
          history: c.history.map((h) => ({
            id: h.id,
            previousStatus: h.previousStatus,
            newStatus: h.newStatus,
            remarks: h.remarks,
            publicRemarks: h.publicRemarks,
            updatedBy: h.updatedBy ? { username: h.updatedBy.username, role: h.updatedBy.role } : null,
            createdAt: h.createdAt,
          })),
        }
      : {}),
  };
}

const landlineSelect = {
  select: { id: true, landlineNumber: true, officeName: true, department: true, railwayDivision: true, location: true },
};

async function listComplaints({ page, pageSize, q, status, category, sortDir }, role) {
  const where = {};
  if (status) where.status = status;
  if (category) where.complaintCategory = category;
  if (q) {
    const digits = normalizeLandline(q);
    where.OR = [
      { complaintNumber: { contains: q.toUpperCase() } },
      ...(digits ? [{ landline: { landlineNumber: { contains: digits } } }] : []),
    ];
  }
  const [items, total] = await prisma.$transaction([
    prisma.complaint.findMany({
      where,
      orderBy: { createdAt: sortDir },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { landline: landlineSelect },
    }),
    prisma.complaint.count({ where }),
  ]);
  return {
    items: items.map((c) => adminView(c, role)),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

async function getComplaintForAdmin(id, role) {
  const c = await prisma.complaint.findUnique({
    where: { id },
    include: {
      landline: landlineSelect,
      history: { orderBy: { createdAt: 'asc' }, include: { updatedBy: { select: { username: true, role: true } } } },
    },
  });
  if (!c) throw new HttpError(404, 'Complaint not found');
  return adminView(c, role);
}

async function updateComplaint(id, input, admin) {
  return prisma.$transaction(async (tx) => {
    // Row lock so two admins cannot race the same status transition.
    await tx.$queryRaw`SELECT id FROM complaints WHERE id = ${id}::uuid FOR UPDATE`;
    const current = await tx.complaint.findUnique({ where: { id } });
    if (!current) throw new HttpError(404, 'Complaint not found');

    const nextStatus = input.status && input.status !== current.status ? input.status : null;
    if (nextStatus && !STATUS_TRANSITIONS[current.status].includes(nextStatus)) {
      throw new HttpError(
        400,
        `Cannot change status from ${current.status.replaceAll('_', ' ')} to ${nextStatus.replaceAll('_', ' ')}`,
      );
    }
    if (current.status === 'CLOSED' && (input.resolutionRemarks || input.rejectionReason)) {
      throw new HttpError(400, 'Closed complaints can only receive internal remarks');
    }

    const data = {};
    if (nextStatus) data.status = nextStatus;
    if (input.internalRemarks) data.adminRemarks = input.internalRemarks;
    if (input.resolutionRemarks) data.resolutionRemarks = input.resolutionRemarks;
    if (nextStatus === 'REJECTED') data.rejectionReason = input.rejectionReason;
    else if (input.rejectionReason && current.status === 'REJECTED') data.rejectionReason = input.rejectionReason;

    const updated = await tx.complaint.update({ where: { id }, data });

    const publicRemarks =
      nextStatus === 'REJECTED'
        ? `Rejected: ${input.rejectionReason}${input.resolutionRemarks ? ` — ${input.resolutionRemarks}` : ''}`
        : input.resolutionRemarks || null;

    await tx.complaintHistory.create({
      data: {
        complaintId: id,
        previousStatus: current.status,
        newStatus: updated.status,
        remarks: input.internalRemarks || null,
        publicRemarks,
        updatedById: admin.id,
      },
    });

    return { before: current, after: updated };
  });
}

async function getAttachment(id) {
  const c = await prisma.complaint.findUnique({
    where: { id },
    select: { attachmentPath: true, attachmentName: true, attachmentMime: true },
  });
  if (!c || !c.attachmentPath) throw new HttpError(404, 'No attachment for this complaint');
  // Stored names are server-generated UUIDs; basename() guards against traversal anyway.
  const filePath = path.join(attachmentDir(), path.basename(c.attachmentPath));
  return { filePath, name: c.attachmentName, mime: c.attachmentMime };
}

module.exports = {
  createComplaint,
  listComplaints,
  getComplaintForAdmin,
  updateComplaint,
  getAttachment,
  nextComplaintNumber,
};
