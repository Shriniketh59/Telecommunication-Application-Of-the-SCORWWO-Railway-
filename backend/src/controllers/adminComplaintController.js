const fs = require('fs');
const complaintService = require('../services/complaintService');
const { logAudit } = require('../services/auditService');
const HttpError = require('../utils/httpError');

async function list(req, res) {
  res.json(await complaintService.listComplaints(req.validated.query, req.admin.role));
}

async function get(req, res) {
  const complaint = await complaintService.getComplaintForAdmin(req.validated.params.id, req.admin.role);
  await logAudit(req, {
    action: 'COMPLAINT_VIEWED',
    entityType: 'Complaint',
    entityId: complaint.id,
    details: { complaintNumber: complaint.complaintNumber },
  });
  res.json({ complaint });
}

async function update(req, res) {
  const { id } = req.validated.params;
  const input = req.validated.body;
  const { before, after } = await complaintService.updateComplaint(id, input, req.admin);
  await logAudit(req, {
    action: before.status !== after.status ? 'COMPLAINT_STATUS_CHANGED' : 'COMPLAINT_REMARKS_ADDED',
    entityType: 'Complaint',
    entityId: id,
    details: {
      complaintNumber: after.complaintNumber,
      from: before.status,
      to: after.status,
      internalRemarks: Boolean(input.internalRemarks),
      resolutionRemarks: Boolean(input.resolutionRemarks),
    },
  });
  const complaint = await complaintService.getComplaintForAdmin(id, req.admin.role);
  res.json({ complaint, message: 'Complaint updated' });
}

async function downloadAttachment(req, res) {
  const { filePath, name, mime } = await complaintService.getAttachment(req.validated.params.id);
  if (!fs.existsSync(filePath)) throw new HttpError(404, 'Attachment file is missing on the server');
  await logAudit(req, { action: 'COMPLAINT_ATTACHMENT_DOWNLOADED', entityType: 'Complaint', entityId: req.validated.params.id });
  res.setHeader('Content-Type', mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(name)}"`);
  fs.createReadStream(filePath).pipe(res);
}

module.exports = { list, get, update, downloadAttachment };
