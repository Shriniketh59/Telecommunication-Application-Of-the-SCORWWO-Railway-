const multer = require('multer');
const env = require('../config/env');
const HttpError = require('../utils/httpError');

const MB = 1024 * 1024;

// Files are kept in memory, then content-checked before being written to disk.
const ATTACHMENT_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'application/pdf': 'pdf',
};

const attachmentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_MB * MB, files: 1, fields: 10 },
  fileFilter: (_req, file, cb) => {
    if (!env.ENABLE_ATTACHMENTS) return cb(new HttpError(400, 'Attachments are disabled'));
    if (!ATTACHMENT_TYPES[file.mimetype]) {
      return cb(new HttpError(400, 'Attachment must be a JPG, PNG or PDF file'));
    }
    cb(null, true);
  },
});

const IMPORT_MIME = new Set([
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel', // browsers often report .csv like this on Windows
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/octet-stream',
]);

const importUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * MB, files: 1 },
  fileFilter: (_req, file, cb) => {
    const name = file.originalname.toLowerCase();
    if (!(name.endsWith('.csv') || name.endsWith('.xlsx')) || !IMPORT_MIME.has(file.mimetype)) {
      return cb(new HttpError(400, 'Upload a .csv or .xlsx file'));
    }
    cb(null, true);
  },
});

/** Checks the file's magic bytes match its declared type. */
function sniffMatches(buffer, mime) {
  if (!buffer || buffer.length < 4) return false;
  if (mime === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mime === 'image/png') return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mime === 'application/pdf') return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  return false;
}

function isXlsx(buffer) {
  // .xlsx is a ZIP container: "PK\x03\x04"
  return buffer && buffer.length > 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
}

module.exports = { attachmentUpload, importUpload, sniffMatches, isXlsx, ATTACHMENT_TYPES };
