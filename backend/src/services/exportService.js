/**
 * CSV export helpers. Values that start with = + - @ (or tab/CR) are prefixed with a
 * single quote so spreadsheet apps never treat them as formulas (CSV injection).
 */
const FORMULA_START = /^[=+\-@\t\r]/;

function cell(value) {
  if (value === null || value === undefined) return '';
  let s = value instanceof Date ? value.toISOString() : String(value);
  if (FORMULA_START.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** columns: [{ header, get: (row) => value }] */
function toCsv(rows, columns) {
  const lines = [columns.map((c) => cell(c.header)).join(',')];
  for (const row of rows) lines.push(columns.map((c) => cell(c.get(row))).join(','));
  // BOM so Excel opens UTF-8 (e.g. em dashes, Indian names) correctly.
  return `﻿${lines.join('\r\n')}\r\n`;
}

function sendCsv(res, filename, csv) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(csv);
}

const stamp = () => new Date().toISOString().slice(0, 10);

module.exports = { toCsv, sendCsv, stamp, cell };
