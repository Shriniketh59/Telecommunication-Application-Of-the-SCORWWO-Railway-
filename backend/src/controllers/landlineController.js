const landlineService = require('../services/landlineService');
const importService = require('../services/importService');
const { logAudit } = require('../services/auditService');
const { isXlsx } = require('../middleware/upload');
const HttpError = require('../utils/httpError');
const { toCsv, sendCsv, stamp } = require('../services/exportService');

function diff(before, after) {
  const changes = {};
  for (const key of Object.keys(after)) {
    if (['updatedAt', 'createdAt', '_count'].includes(key)) continue;
    if (String(before[key]) !== String(after[key])) changes[key] = { from: before[key], to: after[key] };
  }
  return changes;
}

async function list(req, res) {
  res.json(await landlineService.listLandlines(req.validated.query));
}

async function filters(_req, res) {
  res.json(await landlineService.getFilterOptions());
}

async function get(req, res) {
  res.json({ landline: await landlineService.getLandline(req.validated.params.id) });
}

async function checkDuplicate(req, res) {
  const { number, excludeId } = req.validated.query;
  res.json({ landlineNumber: number, duplicate: await landlineService.isDuplicate(number, excludeId) });
}

async function create(req, res) {
  const landline = await landlineService.createLandline(req.validated.body);
  await logAudit(req, {
    action: 'LANDLINE_CREATED',
    entityType: 'Landline',
    entityId: landline.id,
    details: { landlineNumber: landline.landlineNumber },
  });
  res.status(201).json({ landline, message: 'Landline record created' });
}

async function update(req, res) {
  const { before, after } = await landlineService.updateLandline(req.validated.params.id, req.validated.body);
  await logAudit(req, {
    action: 'LANDLINE_UPDATED',
    entityType: 'Landline',
    entityId: after.id,
    details: { landlineNumber: after.landlineNumber, changes: diff(before, after) },
  });
  res.json({ landline: after, message: 'Landline record updated' });
}

async function setStatus(req, res) {
  const { before, after } = await landlineService.updateLandline(req.validated.params.id, req.validated.body);
  await logAudit(req, {
    action: after.operationalStatus === 'ACTIVE' ? 'LANDLINE_ACTIVATED' : 'LANDLINE_DEACTIVATED',
    entityType: 'Landline',
    entityId: after.id,
    details: { landlineNumber: after.landlineNumber, from: before.operationalStatus, to: after.operationalStatus },
  });
  res.json({ landline: after, message: `Landline ${after.operationalStatus === 'ACTIVE' ? 'activated' : 'deactivated'}` });
}

async function remove(req, res) {
  const deleted = await landlineService.deleteLandline(req.validated.params.id);
  await logAudit(req, {
    action: 'LANDLINE_DELETED',
    entityType: 'Landline',
    entityId: deleted.id,
    details: {
      landlineNumber: deleted.landlineNumber,
      officeName: deleted.officeName,
      railwayDivision: deleted.railwayDivision,
    },
  });
  res.json({ message: 'Landline record deleted' });
}

async function importFile(req, res) {
  if (!req.file) throw new HttpError(400, 'Choose a .csv or .xlsx file to upload');
  if (req.file.originalname.toLowerCase().endsWith('.xlsx') && !isXlsx(req.file.buffer)) {
    throw new HttpError(400, 'The file is not a valid .xlsx workbook');
  }
  const { mode } = req.validated.query;
  const summary = await importService.importLandlines(req.file, mode);
  await logAudit(req, {
    action: 'LANDLINE_BULK_IMPORT',
    entityType: 'Landline',
    details: {
      fileName: req.file.originalname.slice(0, 200),
      mode,
      totalRows: summary.totalRows,
      created: summary.created,
      updated: summary.updated,
      skipped: summary.skipped,
      failed: summary.failed,
    },
  });
  res.json(summary);
}

function template(_req, res) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="landline-import-template.csv"');
  res.send(importService.templateCsv());
}

const EXPORT_LIMIT = 10000;

async function exportCsv(req, res) {
  const query = { ...req.validated.query, page: 1, pageSize: EXPORT_LIMIT };
  const { items, total } = await landlineService.listLandlines(query);
  const csv = toCsv(items, [
    { header: 'landline_number', get: (l) => l.landlineNumber },
    { header: 'department', get: (l) => l.department },
    { header: 'office_name', get: (l) => l.officeName },
    { header: 'railway_division', get: (l) => l.railwayDivision },
    { header: 'location', get: (l) => l.location },
    { header: 'section', get: (l) => l.section },
    { header: 'operational_status', get: (l) => l.operationalStatus },
    { header: 'is_public', get: (l) => l.isPublic },
    { header: 'latitude', get: (l) => l.latitude },
    { header: 'longitude', get: (l) => l.longitude },
    { header: 'complaints', get: (l) => l._count?.complaints ?? 0 },
    { header: 'created_at', get: (l) => l.createdAt },
    { header: 'updated_at', get: (l) => l.updatedAt },
  ]);
  await logAudit(req, {
    action: 'LANDLINE_EXPORTED',
    entityType: 'Landline',
    details: { rows: items.length, total, filters: { q: query.q, status: query.status, division: query.division } },
  });
  sendCsv(res, `landlines-${stamp()}.csv`, csv);
}

module.exports = { list, filters, get, checkDuplicate, create, update, setStatus, remove, importFile, template, exportCsv };
