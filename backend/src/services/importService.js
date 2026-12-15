const ExcelJS = require('exceljs');
const { parse } = require('csv-parse/sync');
const prisma = require('../config/prisma');
const { invalidate } = require('../utils/cache');
const HttpError = require('../utils/httpError');
const { createLandlineSchema } = require('../validators/landlineValidators');

const MAX_ROWS = 5000;

// Accepted header spellings -> field name.
const HEADER_MAP = {
  landlinenumber: 'landlineNumber',
  landline: 'landlineNumber',
  number: 'landlineNumber',
  phone: 'landlineNumber',
  department: 'department',
  dept: 'department',
  officename: 'officeName',
  office: 'officeName',
  railwaydivision: 'railwayDivision',
  division: 'railwayDivision',
  location: 'location',
  section: 'section',
  building: 'section',
  sectionbuilding: 'section',
  operationalstatus: 'operationalStatus',
  status: 'operationalStatus',
  ispublic: 'isPublic',
  public: 'isPublic',
  latitude: 'latitude',
  lat: 'latitude',
  longitude: 'longitude',
  lng: 'longitude',
  lon: 'longitude',
};

const TEMPLATE_HEADERS = [
  'landline_number',
  'department',
  'office_name',
  'railway_division',
  'location',
  'section',
  'operational_status',
  'is_public',
  'latitude',
  'longitude',
];

const headerKey = (h) => HEADER_MAP[String(h ?? '').toLowerCase().replace(/[^a-z]/g, '')];

function cellToString(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    if ('text' in value) return String(value.text);
    if ('result' in value) return String(value.result ?? '');
    if (Array.isArray(value.richText)) return value.richText.map((r) => r.text).join('');
    if (value instanceof Date) return value.toISOString();
  }
  return String(value);
}

async function parseXlsx(buffer) {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw new HttpError(400, 'Could not read the Excel file. Make sure it is a valid .xlsx workbook.');
  }
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new HttpError(400, 'The workbook has no sheets');
  const rows = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    // row.values is 1-indexed
    rows.push(row.values.slice(1).map(cellToString));
  });
  return rows;
}

function parseCsv(buffer) {
  try {
    return parse(buffer.toString('utf8').replace(/^﻿/, ''), {
      skip_empty_lines: true,
      relax_column_count: true,
      trim: true,
    });
  } catch (err) {
    throw new HttpError(400, `Could not parse CSV: ${err.message}`);
  }
}

function rowsToRecords(rows) {
  if (rows.length < 2) throw new HttpError(400, 'The file must contain a header row and at least one data row');
  if (rows.length - 1 > MAX_ROWS) throw new HttpError(400, `Too many rows (max ${MAX_ROWS} per upload)`);

  const fields = rows[0].map(headerKey);
  const required = ['landlineNumber', 'department', 'officeName', 'railwayDivision', 'location'];
  const missing = required.filter((f) => !fields.includes(f));
  if (missing.length) {
    throw new HttpError(400, `Missing required column(s): ${missing.join(', ')}. Download the template for the expected format.`);
  }

  return rows.slice(1).map((cells, i) => {
    const record = {};
    fields.forEach((field, col) => {
      if (field) record[field] = String(cells[col] ?? '').trim();
    });
    if (record.operationalStatus !== undefined) {
      const s = record.operationalStatus.toUpperCase();
      record.operationalStatus = s === '' ? undefined : s;
    }
    if (record.isPublic !== undefined) {
      const p = record.isPublic.toLowerCase();
      record.isPublic = p === '' ? undefined : ['true', '1', 'yes', 'y'].includes(p) ? 'true' : 'false';
    }
    if (record.section === '') record.section = null;
    if (record.latitude === '') record.latitude = null;
    if (record.longitude === '') record.longitude = null;
    return { rowNumber: i + 2, record };
  });
}

/**
 * Bulk import. mode=skip leaves existing numbers untouched; mode=upsert updates them.
 * Returns a per-row summary; valid rows are written even if other rows fail.
 */
async function importLandlines(file, mode) {
  const name = file.originalname.toLowerCase();
  let rows;
  if (name.endsWith('.csv')) rows = parseCsv(file.buffer);
  else if (name.endsWith('.xlsx')) rows = await parseXlsx(file.buffer);
  else throw new HttpError(400, 'Only .csv and .xlsx files are supported');

  const entries = rowsToRecords(rows);
  const errors = [];
  const valid = [];
  const seen = new Map();

  for (const { rowNumber, record } of entries) {
    if (Object.values(record).every((v) => v === '' || v === undefined || v === null)) continue;
    const result = createLandlineSchema.safeParse(record);
    if (!result.success) {
      errors.push({ row: rowNumber, message: result.error.issues.map((i) => i.message).join('; ') });
      continue;
    }
    const number = result.data.landlineNumber;
    if (seen.has(number)) {
      errors.push({ row: rowNumber, message: `Duplicate of row ${seen.get(number)} in this file (${number})` });
      continue;
    }
    seen.set(number, rowNumber);
    valid.push({ rowNumber, data: result.data });
  }

  const existing = await prisma.landline.findMany({
    where: { landlineNumber: { in: valid.map((v) => v.data.landlineNumber) } },
    select: { id: true, landlineNumber: true },
  });
  const existingMap = new Map(existing.map((e) => [e.landlineNumber, e.id]));

  let created = 0;
  let updated = 0;
  let skipped = 0;
  const toCreate = [];

  for (const { rowNumber, data } of valid) {
    const existingId = existingMap.get(data.landlineNumber);
    if (!existingId) {
      toCreate.push(data);
    } else if (mode === 'upsert') {
      try {
        await prisma.landline.update({ where: { id: existingId }, data });
        updated += 1;
      } catch (err) {
        errors.push({ row: rowNumber, message: `Update failed: ${err.message}` });
      }
    } else {
      skipped += 1;
      errors.push({ row: rowNumber, message: `Landline ${data.landlineNumber} already exists (skipped)`, level: 'warning' });
    }
  }

  if (toCreate.length) {
    const res = await prisma.landline.createMany({ data: toCreate, skipDuplicates: true });
    created = res.count;
    skipped += toCreate.length - res.count;
  }

  if (created || updated) invalidate('directory', 'stats');

  errors.sort((a, b) => a.row - b.row);
  return {
    totalRows: entries.length,
    created,
    updated,
    skipped,
    failed: errors.filter((e) => e.level !== 'warning').length,
    errors: errors.slice(0, 200),
  };
}

function templateCsv() {
  return [
    TEMPLATE_HEADERS.join(','),
    '0866-2575038,Signal & Telecom,Divisional Office,Vijayawada,Vijayawada Junction,Block B - Room 12,ACTIVE,true,16.5175,80.6198',
  ].join('\n');
}

module.exports = { importLandlines, templateCsv };
