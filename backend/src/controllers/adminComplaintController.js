const fs = require('fs');
const complaintService = require('../services/complaintService');
const { logAudit } = require('../services/auditService');
const { complaintPdf, sendPdf } = require('../services/pdfService');
const { getPublicComplaint } = require('../services/trackingService');
const HttpError = require('../utils/httpError');
const { toCsv, sendCsv, stamp } = require('../services/exportService');
const { COMPLAINT_CATEGORIES, COMPLAINT_STATUSES } = require('../config/constants');

async function list(req, res) {
  res.json(await complaintService.listComplaints(req.validated.query, req.admin));
}

async function get(req, res) {
  const complaint = await complaintService.getComplaintForAdmin(req.validated.params.id, req.admin);
  await logAudit(req, {
    action: 'COMPLAINT_VIEWED',
    entityType: 'Complaint',
    entityId: complaint.id,
    details: { complaintNumber: complaint.complaintNumber },
  });
  res.json({ complaint });
}

/** The same letter the citizen gets: no internal remarks, mobile number masked. */
async function downloadPdf(req, res) {
  const { id, complaintNumber } = await complaintService.getComplaintForAdmin(req.validated.params.id, req.admin);
  await logAudit(req, { action: 'COMPLAINT_PDF_DOWNLOADED', entityType: 'Complaint', entityId: id, details: { complaintNumber } });
  sendPdf(res, `${complaintNumber}.pdf`, complaintPdf(await getPublicComplaint(id)));
}

async function update(req, res) {
  const { id } = req.validated.params;
  const input = req.validated.body;
  const { before, after } = await complaintService.updateComplaint(id, input, req.admin);
  await logAudit(req, {
    action:
      before.status !== after.status
        ? 'COMPLAINT_STATUS_CHANGED'
        : before.assignedToId !== after.assignedToId
          ? 'COMPLAINT_ASSIGNED'
          : 'COMPLAINT_UPDATED',
    entityType: 'Complaint',
    entityId: id,
    details: {
      complaintNumber: after.complaintNumber,
      from: before.status,
      to: after.status,
      internalRemarks: Boolean(input.internalRemarks),
      resolutionRemarks: Boolean(input.resolutionRemarks),
      assignedTo: after.assignedToId,
      dueAt: after.dueAt,
    },
  });
  const complaint = await complaintService.getComplaintForAdmin(id, req.admin);
  res.json({ complaint, message: 'Complaint updated' });
}

async function downloadAttachment(req, res) {
  const { filePath, name, mime } = await complaintService.getAttachment(req.validated.params.id, req.admin);
  if (!fs.existsSync(filePath)) throw new HttpError(404, 'Attachment file is missing on the server');
  await logAudit(req, { action: 'COMPLAINT_ATTACHMENT_DOWNLOADED', entityType: 'Complaint', entityId: req.validated.params.id });
  res.setHeader('Content-Type', mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(name)}"`);
  fs.createReadStream(filePath).pipe(res);
}

async function exportCsv(req, res) {
  const query = { ...req.validated.query, page: 1, pageSize: 10000 };
  const { items, total } = await complaintService.listComplaints(query, req.admin);
  const csv = toCsv(items, [
    { header: 'complaint_id', get: (c) => c.complaintNumber },
    { header: 'status', get: (c) => COMPLAINT_STATUSES[c.status] },
    { header: 'category', get: (c) => COMPLAINT_CATEGORIES[c.complaintCategory] },
    { header: 'landline_number', get: (c) => c.landline.landlineNumber },
    { header: 'office_name', get: (c) => c.landline.officeName },
    { header: 'railway_division', get: (c) => c.landline.railwayDivision },
    // Decrypted only for ADMIN / SUPER_ADMIN; VIEWER exports get the masked value.
    { header: 'mobile_number', get: (c) => c.mobileNumber },
    { header: 'assigned_to', get: (c) => c.assignedTo?.username },
    { header: 'due_at', get: (c) => c.dueAt },
    { header: 'overdue', get: (c) => c.overdue },
    { header: 'resolved_at', get: (c) => c.resolvedAt },
    { header: 'feedback_rating', get: (c) => c.feedback?.rating },
    { header: 'description', get: (c) => c.description },
    { header: 'resolution_remarks', get: (c) => c.resolutionRemarks },
    { header: 'internal_remarks', get: (c) => c.adminRemarks },
    { header: 'rejection_reason', get: (c) => c.rejectionReason },
    { header: 'submitted_at', get: (c) => c.createdAt },
    { header: 'updated_at', get: (c) => c.updatedAt },
  ]);
  await logAudit(req, {
    action: 'COMPLAINT_EXPORTED',
    entityType: 'Complaint',
    details: { rows: items.length, total, filters: { q: query.q, status: query.status, category: query.category } },
  });
  sendCsv(res, `complaints-${stamp()}.csv`, csv);
}

async function assignable(_req, res) {
  res.json({ items: await complaintService.listAssignable() });
}

module.exports = { downloadPdf, list, get, update, downloadAttachment, exportCsv, assignable };
