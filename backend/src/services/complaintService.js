const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const prisma = require('../config/prisma');
const env = require('../config/env');
const HttpError = require('../utils/httpError');
const { encrypt, decrypt, hmac } = require('../utils/crypto');
const { maskMobile, normalizeLandline } = require('../utils/normalize');
const { STATUS_TRANSITIONS, ROLES, SLA_HOURS, OPEN_STATUSES, COMPLAINT_STATUSES, complaintScope } = require('../config/constants');
const { sniffMatches, ATTACHMENT_TYPES } = require('../middleware/upload');
const { notifyNewComplaint } = require('./notificationService');
const { publish } = require('./liveEvents');
const { sendStatusUpdate } = require('./smsService');
const outageService = require('./outageService');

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
  const landline = await prisma.landline.findUnique({ where: { landlineNumber }, select: { id: true, landlineNumber: true, railwayDivision: true } });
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
          dueAt: new Date(Date.now() + SLA_HOURS[complaintCategory] * 3600 * 1000),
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
    const assignee = await autoAssign(complaint.id, landline.railwayDivision).catch((err) => {
      console.error('[assign] auto-assign failed', err);
      return null;
    });
    publish('complaint.created', {
      id: complaint.id,
      complaintNumber: complaint.complaintNumber,
      landlineNumber: landline.landlineNumber,
      category: complaint.complaintCategory,
      assignedToId: assignee?.id ?? null,
    });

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

const isOverdue = (c) => Boolean(c.dueAt && OPEN_STATUSES.includes(c.status) && new Date(c.dueAt) < new Date());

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
    assignedTo: c.assignedTo ? { id: c.assignedTo.id, username: c.assignedTo.username, role: c.assignedTo.role } : null,
    assignedAt: c.assignedAt,
    dueAt: c.dueAt,
    escalatedAt: c.escalatedAt,
    resolvedAt: c.resolvedAt,
    fieldStatus: c.fieldStatus ?? null,
    fieldUpdatedAt: c.fieldUpdatedAt ?? null,
    overdue: isOverdue(c),
    feedback: c.feedback ?? null,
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
  select: {
    id: true,
    landlineNumber: true,
    officeName: true,
    department: true,
    railwayDivision: true,
    location: true,
    section: true,
    latitude: true,
    longitude: true,
  },
};
const assigneeSelect = { select: { id: true, username: true, role: true } };

async function listComplaints({ page, pageSize, q, status, category, sortDir, assigned, overdue }, actor) {
  const where = {};
  if (status) where.status = status;
  if (category) where.complaintCategory = category;
  if (assigned === 'me') where.assignedToId = actor.id;
  else if (assigned === 'unassigned') where.assignedToId = null;
  Object.assign(where, complaintScope(actor)); // last, so no filter can widen it
  if (overdue) {
    where.dueAt = { lt: new Date() };
    // Only open complaints can be overdue, so a closed status + overdue matches nothing.
    where.status = { in: OPEN_STATUSES.filter((s) => !status || s === status) };
  }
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
      include: { landline: landlineSelect, assignedTo: assigneeSelect, feedback: { select: { rating: true, comment: true, createdAt: true } } },
    }),
    prisma.complaint.count({ where }),
  ]);
  // How many open complaints exist for each line on this page (duplicate reports of the same fault).
  const lineIds = [...new Set(items.map((c) => c.landlineId))];
  const groups = lineIds.length
    ? await prisma.complaint.groupBy({
        by: ['landlineId'],
        where: { landlineId: { in: lineIds }, status: { in: OPEN_STATUSES } },
        _count: { _all: true },
      })
    : [];
  const openByLine = Object.fromEntries(groups.map((g) => [g.landlineId, g._count._all]));
  return {
    items: items.map((c) => ({ ...adminView(c, actor.role), openReportsForLine: openByLine[c.landlineId] ?? 0 })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

async function getComplaintForAdmin(id, actor) {
  const c = await prisma.complaint.findFirst({
    where: { id, ...complaintScope(actor) },
    include: {
      landline: landlineSelect,
      assignedTo: assigneeSelect,
      feedback: { select: { rating: true, comment: true, createdAt: true } },
      history: { orderBy: { createdAt: 'asc' }, include: { updatedBy: { select: { username: true, role: true } } } },
    },
  });
  if (!c) throw new HttpError(404, 'Complaint not found');
  return adminView(c, actor.role);
}

/** Active accounts complaints can be assigned to. */
async function listAssignable() {
  return prisma.admin.findMany({
    where: { isActive: true, role: { in: [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.STAFF] } },
    select: { id: true, username: true, role: true },
    orderBy: [{ role: 'asc' }, { username: 'asc' }],
  });
}

async function updateComplaint(id, input, admin) {
  const result = await updateComplaintTx(id, input, admin);
  const { before, after, publicRemarks } = result;
  publish('complaint.updated', { id: after.id, complaintNumber: after.complaintNumber, status: after.status, assignedToId: after.assignedToId });
  if (before.status !== after.status) {
    // Tell the citizen. Never block or fail the admin's update because of SMS.
    try {
      sendStatusUpdate(decrypt(after.mobileNumber), after.complaintNumber, COMPLAINT_STATUSES[after.status], publicRemarks).catch((err) =>
        console.error('[sms] status update failed:', err.message),
      );
    } catch (err) {
      console.error('[sms] could not prepare status update:', err.message);
    }
  }
  return { before, after };
}

async function updateComplaintTx(id, input, admin) {
  return prisma.$transaction(async (tx) => {
    // Row lock so two admins cannot race the same status transition.
    await tx.$queryRaw`SELECT id FROM complaints WHERE id = ${id}::uuid FOR UPDATE`;
    const current = await tx.complaint.findUnique({ where: { id } });
    if (!current) throw new HttpError(404, 'Complaint not found');
    if (admin.role === ROLES.STAFF && current.assignedToId !== admin.id) {
      throw new HttpError(403, 'You can only update complaints assigned to you');
    }

    // Assignment (admins only)
    let assignee;
    const assignmentChange = input.assignedToId !== undefined && input.assignedToId !== current.assignedToId;
    if (assignmentChange) {
      if (admin.role === ROLES.STAFF) throw new HttpError(403, 'Only administrators can assign complaints');
      if (input.assignedToId) {
        assignee = await tx.admin.findFirst({
          where: { id: input.assignedToId, isActive: true, role: { in: [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.STAFF] } },
          select: { id: true, username: true },
        });
        if (!assignee) throw new HttpError(400, 'Choose an active admin or staff member to assign to');
      }
    }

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
    if (assignmentChange) {
      data.assignedToId = input.assignedToId || null;
      data.assignedAt = input.assignedToId ? new Date() : null;
    }
    if (input.dueAt !== undefined && admin.role !== ROLES.STAFF) data.dueAt = input.dueAt;
    if (nextStatus === 'RESOLVED') data.resolvedAt = new Date();
    else if (nextStatus && OPEN_STATUSES.includes(nextStatus)) data.resolvedAt = null;
    // Reopened: the earlier "Fixed" no longer applies.
    if (nextStatus && OPEN_STATUSES.includes(nextStatus) && !OPEN_STATUSES.includes(current.status)) {
      data.fieldStatus = null;
      data.fieldUpdatedAt = null;
    }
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

    const internal = [
      assignmentChange ? (assignee ? `Assigned to ${assignee.username}.` : 'Unassigned.') : null,
      input.dueAt !== undefined && admin.role !== ROLES.STAFF ? `Due date set to ${input.dueAt ? input.dueAt.toISOString() : 'none'}.` : null,
      input.internalRemarks || null,
    ]
      .filter(Boolean)
      .join(' ');

    await tx.complaintHistory.create({
      data: {
        complaintId: id,
        previousStatus: current.status,
        newStatus: updated.status,
        remarks: internal || null,
        publicRemarks,
        updatedById: admin.id,
      },
    });

    return { before: current, after: updated, publicRemarks };
  });
}

async function getAttachment(id, actor) {
  const c = await prisma.complaint.findFirst({
    where: { id, ...complaintScope(actor) },
    select: { attachmentPath: true, attachmentName: true, attachmentMime: true },
  });
  if (!c || !c.attachmentPath) throw new HttpError(404, 'No attachment for this complaint');
  // Stored names are server-generated UUIDs; basename() guards against traversal anyway.
  const filePath = path.join(attachmentDir(), path.basename(c.attachmentPath));
  return { filePath, name: c.attachmentName, mime: c.attachmentMime };
}

/**
 * Marks open complaints past their due date as escalated and raises an admin notification.
 * Runs on a timer in server.js; safe to run repeatedly (each complaint escalates once).
 */
async function runEscalation(now = new Date()) {
  const overdue = await prisma.complaint.findMany({
    where: { status: { in: OPEN_STATUSES }, dueAt: { lt: now }, escalatedAt: null },
    select: { id: true, complaintNumber: true, assignedTo: { select: { username: true } }, landline: { select: { landlineNumber: true } } },
    take: 500,
  });
  if (!overdue.length) return 0;
  await prisma.$transaction([
    prisma.complaint.updateMany({ where: { id: { in: overdue.map((c) => c.id) } }, data: { escalatedAt: now } }),
    prisma.adminNotification.createMany({
      data: overdue.map((c) => ({
        type: 'SLA_BREACH',
        title: `Overdue: ${c.complaintNumber}`,
        message: `Complaint for landline ${c.landline.landlineNumber} has passed its resolution target${
          c.assignedTo ? ` (assigned to ${c.assignedTo.username})` : ' and is not assigned'
        }.`,
        complaintId: c.id,
      })),
    }),
  ]);
  publish('complaint.escalated', { count: overdue.length });
  return overdue.length;
}

/**
 * Auto-assignment: give a new complaint to the active field staff member of the
 * line's division with the fewest open complaints. No-op if the division has no staff.
 */
async function autoAssign(complaintId, railwayDivision) {
  const staff = await prisma.admin.findMany({
    where: { isActive: true, role: ROLES.STAFF, homeDivision: { equals: railwayDivision, mode: 'insensitive' } },
    select: { id: true, username: true, _count: { select: { assignedComplaints: { where: { status: { in: OPEN_STATUSES } } } } } },
  });
  if (!staff.length) return null;
  staff.sort((a, b) => a._count.assignedComplaints - b._count.assignedComplaints || a.username.localeCompare(b.username));
  const pick = staff[0];
  await prisma.$transaction([
    prisma.complaint.update({ where: { id: complaintId }, data: { assignedToId: pick.id, assignedAt: new Date() } }),
    prisma.complaintHistory.create({
      data: { complaintId, previousStatus: 'SUBMITTED', newStatus: 'SUBMITTED', remarks: `Auto-assigned to ${pick.username} (${railwayDivision} division).` },
    }),
  ]);
  return pick;
}

/**
 * Pre-check before a citizen files a complaint: is the line known, is it already
 * reported, is there a known outage? Returns no complaint IDs or personal data.
 */
async function checkLandline(landlineNumber) {
  const line = await prisma.landline.findUnique({
    where: { landlineNumber },
    select: { id: true, landlineNumber: true, officeName: true, railwayDivision: true, isPublic: true },
  });
  if (!line) return { found: false, openReports: 0, latest: null, outages: [] };
  const [open, outages] = await Promise.all([
    prisma.complaint.findMany({
      where: { landlineId: line.id, status: { in: OPEN_STATUSES } },
      orderBy: { createdAt: 'desc' },
      select: { status: true, createdAt: true, updatedAt: true },
    }),
    outageService.activeFor(line.landlineNumber, line.railwayDivision),
  ]);
  const latest = open[0];
  return {
    found: true,
    officeName: line.isPublic ? line.officeName : null,
    openReports: open.length,
    latest: latest ? { status: latest.status, statusLabel: COMPLAINT_STATUSES[latest.status], reportedAt: latest.createdAt, updatedAt: latest.updatedAt } : null,
    outages,
  };
}

module.exports = {
  saveAttachment,
  autoAssign,
  checkLandline,
  runEscalation,
  listAssignable,
  createComplaint,
  listComplaints,
  getComplaintForAdmin,
  updateComplaint,
  getAttachment,
  nextComplaintNumber,
};
