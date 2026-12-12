/**
 * Admin productivity tools: bulk complaint actions, reply templates, team workload,
 * landline change history and admin quick search. Mounted under /api/admin after
 * the main admin router's authentication, CSRF and password-change guards.
 */
const { Router } = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const validate = require('../middleware/validate');
const { authorize } = require('../middleware/auth');
const { ROLES, WRITE_ROLES, OPEN_STATUSES, COMPLAINT_STATUSES } = require('../config/constants');
const { uuidParam, text, optionalText } = require('../validators/common');
const complaintService = require('../services/complaintService');
const { logAudit } = require('../services/auditService');
const HttpError = require('../utils/httpError');
const { normalizeLandline } = require('../utils/normalize');

const router = Router();
const ALL = Object.values(ROLES);

// ---------------- Bulk complaint actions ----------------
const bulkSchema = z
  .object({
    ids: z.array(z.string().uuid()).min(1, 'Select at least one complaint').max(100, 'At most 100 at a time'),
    status: z.enum(Object.keys(COMPLAINT_STATUSES)).optional(),
    assignedToId: z
      .union([z.string().uuid('Invalid assignee'), z.literal(''), z.null()])
      .optional()
      .transform((v) => (v === '' ? null : v)),
    internalRemarks: optionalText(2000, 'Internal remarks'),
    resolutionRemarks: optionalText(2000, 'Resolution remarks'),
    rejectionReason: optionalText(1000, 'Rejection reason'),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (!v.status && v.assignedToId === undefined) ctx.addIssue({ code: 'custom', message: 'Choose a status or an assignee for the selected complaints' });
    if (v.status === 'REJECTED' && !(v.rejectionReason && v.rejectionReason.length >= 5)) {
      ctx.addIssue({ code: 'custom', path: ['rejectionReason'], message: 'A rejection reason is required' });
    }
  });

router.post('/complaints/bulk', authorize(...WRITE_ROLES), validate({ body: bulkSchema }), async (req, res) => {
  const { ids, ...change } = req.validated.body;
  const results = [];
  // One at a time: each complaint keeps its own transition rules, history row, live event and SMS.
  for (const id of [...new Set(ids)]) {
    try {
      const { after } = await complaintService.updateComplaint(id, change, req.admin);
      results.push({ id, ok: true, complaintNumber: after.complaintNumber, status: after.status });
    } catch (err) {
      results.push({ id, ok: false, error: err instanceof HttpError ? err.message : 'Update failed' });
    }
  }
  const updated = results.filter((r) => r.ok).length;
  await logAudit(req, {
    action: 'COMPLAINT_BULK_UPDATE',
    entityType: 'Complaint',
    details: { requested: ids.length, updated, failed: results.length - updated, status: change.status, assignedToId: change.assignedToId },
  });
  res.json({ updated, failed: results.length - updated, results, message: `${updated} complaint(s) updated` });
});

// ---------------- Reply templates ----------------
const templateSchema = z.object({ title: text(3, 120, 'Title'), body: text(5, 2000, 'Text') }).strict();

router.get('/reply-templates', authorize(...ALL), async (_req, res) => {
  const items = await prisma.replyTemplate.findMany({
    orderBy: { title: 'asc' },
    include: { createdBy: { select: { username: true } } },
  });
  res.json({ items });
});
router.post('/reply-templates', authorize(...WRITE_ROLES), validate({ body: templateSchema }), async (req, res) => {
  const t = await prisma.replyTemplate.create({ data: { ...req.validated.body, createdById: req.admin.id } });
  await logAudit(req, { action: 'TEMPLATE_CREATED', entityType: 'ReplyTemplate', entityId: t.id, details: { title: t.title } });
  res.status(201).json({ template: t, message: 'Template saved' });
});
router.put('/reply-templates/:id', authorize(...WRITE_ROLES), validate({ params: uuidParam, body: templateSchema.partial() }), async (req, res) => {
  const t = await prisma.replyTemplate.update({ where: { id: req.validated.params.id }, data: req.validated.body });
  await logAudit(req, { action: 'TEMPLATE_UPDATED', entityType: 'ReplyTemplate', entityId: t.id, details: { title: t.title } });
  res.json({ template: t, message: 'Template updated' });
});
router.delete('/reply-templates/:id', authorize(...WRITE_ROLES), validate({ params: uuidParam }), async (req, res) => {
  const t = await prisma.replyTemplate.delete({ where: { id: req.validated.params.id } });
  await logAudit(req, { action: 'TEMPLATE_DELETED', entityType: 'ReplyTemplate', entityId: t.id, details: { title: t.title } });
  res.json({ message: 'Template deleted' });
});

// ---------------- Team workload ----------------
router.get('/workload', authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.VIEWER), async (_req, res) => {
  const people = await prisma.admin.findMany({
    where: { isActive: true, role: { in: [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.STAFF] } },
    select: { id: true, username: true, role: true },
    orderBy: { username: 'asc' },
  });
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const rows = await prisma.$queryRaw`
    SELECT assigned_to AS id,
           COUNT(*) FILTER (WHERE status::text = ANY(${OPEN_STATUSES})) AS open,
           COUNT(*) FILTER (WHERE status::text = ANY(${OPEN_STATUSES}) AND due_at < NOW()) AS overdue,
           COUNT(*) FILTER (WHERE resolved_at >= ${since}) AS resolved30,
           AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600) FILTER (WHERE resolved_at >= ${since}) AS avg_hours30
      FROM complaints
     WHERE assigned_to IS NOT NULL
     GROUP BY assigned_to`;
  const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
  const n = (v) => (v == null ? 0 : Number(v));
  const unassigned = await prisma.complaint.count({ where: { assignedToId: null, status: { in: OPEN_STATUSES } } });
  res.json({
    unassigned,
    items: people
      .map((p) => {
        const r = byId[p.id] ?? {};
        return {
          ...p,
          open: n(r.open),
          overdue: n(r.overdue),
          resolvedLast30Days: n(r.resolved30),
          avgResolutionHours: r.avg_hours30 == null ? null : Math.round(Number(r.avg_hours30) * 10) / 10,
        };
      })
      .sort((a, b) => b.open - a.open || a.username.localeCompare(b.username)),
  });
});

// ---------------- Landline change history ----------------
router.get('/landlines/:id/history', authorize(...ALL), validate({ params: uuidParam }), async (req, res) => {
  const items = await prisma.auditLog.findMany({
    where: { entityType: 'Landline', entityId: req.validated.params.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: { id: true, action: true, details: true, createdAt: true, admin: { select: { username: true } } },
  });
  res.json({ items });
});

// ---------------- Office 360 (CRM account view of one landline) ----------------
router.get('/landlines/:id/overview', authorize(...ALL), validate({ params: uuidParam }), async (req, res) => {
  const id = req.validated.params.id;
  const line = await prisma.landline.findUnique({ where: { id } });
  if (!line) throw new HttpError(404, 'Landline record not found');
  const scope = req.admin.role === ROLES.STAFF ? { assignedToId: req.admin.id } : {};
  const complaints = await prisma.complaint.findMany({
    where: { landlineId: id, ...scope },
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: {
      id: true, complaintNumber: true, status: true, complaintCategory: true, createdAt: true, resolvedAt: true, dueAt: true,
      assignedTo: { select: { username: true } },
      feedback: { select: { rating: true } },
    },
  });
  const resolved = complaints.filter((c) => c.resolvedAt);
  const ratings = complaints.filter((c) => c.feedback).map((c) => c.feedback.rating);
  const outages = await require('../services/outageService').activeFor(line.landlineNumber, line.railwayDivision);
  res.json({
    landline: line,
    stats: {
      total: complaints.length,
      open: complaints.filter((c) => OPEN_STATUSES.includes(c.status)).length,
      avgResolutionHours: resolved.length
        ? Math.round((resolved.reduce((s, c) => s + (c.resolvedAt - c.createdAt), 0) / resolved.length / 3600000) * 10) / 10
        : null,
      averageRating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null,
      lastComplaintAt: complaints[0]?.createdAt ?? null,
    },
    complaints: complaints.map((c) => ({ ...c, statusLabel: COMPLAINT_STATUSES[c.status] })),
    outages,
  });
});

// ---------------- Quick search (Ctrl+K) ----------------
router.get(
  '/quick-search',
  authorize(...ALL),
  validate({ query: z.object({ q: z.string().trim().min(2, 'Type at least 2 characters').max(60) }) }),
  async (req, res) => {
    const { q } = req.validated.query;
    const digits = normalizeLandline(q);
    const scope = req.admin.role === ROLES.STAFF ? { assignedToId: req.admin.id } : {};
    const [complaints, landlines] = await Promise.all([
      prisma.complaint.findMany({
        where: {
          ...scope,
          OR: [{ complaintNumber: { contains: q.toUpperCase() } }, ...(digits ? [{ landline: { landlineNumber: { contains: digits } } }] : [])],
        },
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: { id: true, complaintNumber: true, status: true, landline: { select: { landlineNumber: true, officeName: true } } },
      }),
      prisma.landline.findMany({
        where: {
          OR: [
            ...(digits ? [{ landlineNumber: { contains: digits } }] : []),
            { officeName: { contains: q, mode: 'insensitive' } },
            { department: { contains: q, mode: 'insensitive' } },
          ],
        },
        orderBy: { officeName: 'asc' },
        take: 6,
        select: { id: true, landlineNumber: true, officeName: true, railwayDivision: true },
      }),
    ]);
    res.json({
      complaints: complaints.map((c) => ({ ...c, statusLabel: COMPLAINT_STATUSES[c.status] })),
      landlines,
    });
  },
);

module.exports = router;
