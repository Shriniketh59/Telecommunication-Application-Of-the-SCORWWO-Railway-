/**
 * Work features: complaint chat, field staff jobs & quick actions,
 * repeat-fault (chronic line) detection and directory data-quality checks.
 */
const fs = require('fs');
const { Router } = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const validate = require('../middleware/validate');
const { authorize } = require('../middleware/auth');
const { attachmentUpload, sniffMatches } = require('../middleware/upload');
const { ROLES, OPEN_STATUSES, COMPLAINT_ROLES, COMPLAINT_STATUSES } = require('../config/constants');
const { uuidParam, text, optionalText, booleanish } = require('../validators/common');
const messageService = require('../services/messageService');
const complaintService = require('../services/complaintService');
const { publish } = require('../services/liveEvents');
const { logAudit } = require('../services/auditService');
const HttpError = require('../utils/httpError');

const router = Router();
const ALL = Object.values(ROLES);

// ---------------- Complaint chat (admin side) ----------------
router.get('/complaints/:id/messages', authorize(...ALL), validate({ params: uuidParam }), async (req, res) => {
  res.json({ items: await messageService.listForAdmin(req.validated.params.id, req.admin) });
});

router.post(
  '/complaints/:id/messages',
  authorize(...COMPLAINT_ROLES),
  attachmentUpload.single('attachment'),
  validate({ params: uuidParam, body: z.object({ body: text(1, 1000, 'Message'), internal: booleanish.default(false) }) }),
  async (req, res) => {
    const m = await messageService.addStaffMessage(req.validated.params.id, req.admin, req.validated.body, req.file);
    await logAudit(req, { action: m.internal ? 'COMPLAINT_NOTE_ADDED' : 'COMPLAINT_REPLY_SENT', entityType: 'Complaint', entityId: req.validated.params.id });
    res.status(201).json({ message: m });
  },
);

router.get(
  '/complaints/:id/messages/:mid/attachment',
  authorize(...ALL),
  validate({ params: z.object({ id: z.string().uuid(), mid: z.string().uuid() }) }),
  async (req, res) => {
    const { filePath, name, mime } = await messageService.attachmentFor(req.validated.params.id, req.validated.params.mid, req.admin);
    res.setHeader('Content-Type', mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(name)}"`);
    fs.createReadStream(filePath).pipe(res);
  },
);

// ---------------- Field staff: my jobs + quick actions ----------------
router.get('/my-jobs', authorize(...COMPLAINT_ROLES), async (req, res) => {
  const items = await prisma.complaint.findMany({
    where: { assignedToId: req.admin.id, status: { in: OPEN_STATUSES } },
    orderBy: [{ dueAt: 'asc' }],
    take: 50,
    select: {
      id: true,
      complaintNumber: true,
      status: true,
      complaintCategory: true,
      description: true,
      dueAt: true,
      fieldStatus: true,
      fieldUpdatedAt: true,
      landline: { select: { landlineNumber: true, officeName: true, location: true, section: true, latitude: true, longitude: true } },
    },
  });
  res.json({ items: items.map((c) => ({ ...c, statusLabel: COMPLAINT_STATUSES[c.status], overdue: Boolean(c.dueAt && c.dueAt < new Date()) })) });
});

const FIELD_TEXT = {
  EN_ROUTE: 'A lineman is on the way to the office.',
  ON_SITE: 'Our lineman has reached the office and is checking the line.',
};

router.post(
  '/complaints/:id/field',
  authorize(...COMPLAINT_ROLES),
  attachmentUpload.single('photo'),
  validate({ params: uuidParam, body: z.object({ step: z.enum(['EN_ROUTE', 'ON_SITE', 'FIXED']), note: optionalText(1000, 'Note') }) }),
  async (req, res) => {
    const { id } = req.validated.params;
    const { step, note } = req.validated.body;
    const c = await prisma.complaint.findUnique({ where: { id }, select: { id: true, status: true, assignedToId: true, complaintNumber: true } });
    if (!c) throw new HttpError(404, 'Complaint not found');
    if (req.admin.role === ROLES.STAFF && c.assignedToId !== req.admin.id) throw new HttpError(403, 'This job is not assigned to you');
    if (!OPEN_STATUSES.includes(c.status)) throw new HttpError(400, 'This complaint is no longer open');
    if (step === 'FIXED' && !req.file && !note) throw new HttpError(400, 'Add a photo or a short note about the repair');

    // Check the photo first, so a bad file never leaves the job half updated.
    if (req.file && !sniffMatches(req.file.buffer, req.file.mimetype)) throw new HttpError(400, 'The photo content does not match its file type');

    // Status moves with the field step (each change keeps history, live event and SMS).
    if (step === 'FIXED') {
      await complaintService.updateComplaint(id, { status: 'RESOLVED', resolutionRemarks: note || 'The line has been repaired and tested.' }, req.admin);
    } else if (c.status !== 'IN_PROGRESS') {
      await complaintService.updateComplaint(id, { status: 'IN_PROGRESS', resolutionRemarks: FIELD_TEXT[step] }, req.admin);
    } else {
      await prisma.complaintHistory.create({
        data: { complaintId: id, previousStatus: c.status, newStatus: c.status, publicRemarks: FIELD_TEXT[step], updatedById: req.admin.id },
      });
    }
    await prisma.complaint.update({ where: { id }, data: { fieldStatus: step, fieldUpdatedAt: new Date() } });

    // Repair photo / note is kept as an internal message for the team.
    if (req.file || (note && step !== 'FIXED')) {
      await messageService.addStaffMessage(id, req.admin, { body: note || `${step.replace('_', ' ').toLowerCase()} — photo`, internal: true }, req.file);
    }
    publish('complaint.updated', { id, complaintNumber: c.complaintNumber, fieldStatus: step, assignedToId: c.assignedToId });
    await logAudit(req, { action: `FIELD_${step}`, entityType: 'Complaint', entityId: id });
    res.json({ complaint: await complaintService.getComplaintForAdmin(id, req.admin), message: step === 'FIXED' ? 'Marked as fixed' : 'Updated' });
  },
);

// ---------------- Repeat faults (chronic lines) ----------------
const repeatQuery = z.object({
  days: z.coerce.number().int().min(7).max(365).default(30),
  min: z.coerce.number().int().min(2).max(20).default(3),
});

async function repeatFaults(days, min) {
  const since = new Date(Date.now() - days * 24 * 3600e3);
  const rows = await prisma.$queryRaw`
    SELECT l.id, l.landline_number AS "landlineNumber", l.office_name AS "officeName", l.department,
           l.railway_division AS "railwayDivision", l.location, l.operational_status::text AS "operationalStatus",
           COUNT(*) AS complaints,
           COUNT(*) FILTER (WHERE c.status::text = ANY(${OPEN_STATUSES})) AS open,
           MAX(c.created_at) AS "lastAt",
           MODE() WITHIN GROUP (ORDER BY c.complaint_category) AS "topCategory"
      FROM complaints c JOIN landlines l ON l.id = c.landline_id
     WHERE c.created_at >= ${since}
     GROUP BY l.id
    HAVING COUNT(*) >= ${min}
     ORDER BY complaints DESC, "lastAt" DESC
     LIMIT 100`;
  return rows.map((r) => ({ ...r, complaints: Number(r.complaints), open: Number(r.open) }));
}

router.get('/repeat-faults', authorize(...ALL), validate({ query: repeatQuery }), async (req, res) => {
  const { days, min } = req.validated.query;
  res.json({ days, min, items: await repeatFaults(days, min) });
});

// ---------------- Data quality ----------------
router.get('/data-quality', authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.VIEWER), async (_req, res) => {
  const dayAgo = new Date(Date.now() - 24 * 3600e3);
  const [missingLocation, missingLocationCount, inactiveWithOpen, duplicates, unassignedOld, staffWithoutDivision, divisions] = await Promise.all([
    prisma.landline.findMany({
      where: { OR: [{ latitude: null }, { longitude: null }] },
      select: { id: true, landlineNumber: true, officeName: true, railwayDivision: true },
      take: 25,
      orderBy: { officeName: 'asc' },
    }),
    prisma.landline.count({ where: { OR: [{ latitude: null }, { longitude: null }] } }),
    prisma.landline.findMany({
      where: { operationalStatus: 'INACTIVE', complaints: { some: { status: { in: OPEN_STATUSES } } } },
      select: { id: true, landlineNumber: true, officeName: true, railwayDivision: true, _count: { select: { complaints: { where: { status: { in: OPEN_STATUSES } } } } } },
      take: 50,
    }),
    prisma.$queryRaw`
      SELECT lower(office_name) AS key, MIN(office_name) AS "officeName", MIN(location) AS location, MIN(department) AS department,
             COUNT(*) AS count, ARRAY_AGG(landline_number ORDER BY landline_number) AS numbers
        FROM landlines
       GROUP BY lower(office_name), lower(location), lower(department)
      HAVING COUNT(*) > 1
       ORDER BY COUNT(*) DESC
       LIMIT 30`,
    prisma.complaint.count({ where: { assignedToId: null, status: { in: OPEN_STATUSES }, createdAt: { lt: dayAgo } } }),
    prisma.admin.findMany({ where: { role: ROLES.STAFF, isActive: true, homeDivision: null }, select: { id: true, username: true } }),
    prisma.landline.findMany({ distinct: ['railwayDivision'], select: { railwayDivision: true } }),
  ]);
  const staffDivisions = await prisma.admin.findMany({ where: { role: ROLES.STAFF, isActive: true, homeDivision: { not: null } }, select: { homeDivision: true } });
  const covered = new Set(staffDivisions.map((s) => s.homeDivision.toLowerCase()));
  res.json({
    missingLocation: { count: missingLocationCount, items: missingLocation },
    inactiveWithOpen: inactiveWithOpen.map((l) => ({ ...l, openComplaints: l._count.complaints })),
    possibleDuplicates: duplicates.map((d) => ({ ...d, count: Number(d.count) })),
    unassignedOverADay: unassignedOld,
    staffWithoutDivision,
    divisionsWithoutStaff: divisions.map((d) => d.railwayDivision).filter((d) => !covered.has(d.toLowerCase())),
  });
});

module.exports = router;
module.exports.repeatFaults = repeatFaults;
