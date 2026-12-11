const { z } = require('zod');
const { normalizeLandline, isValidLandline, normalizeMobile, cleanText } = require('../utils/normalize');

const text = (min, max, label) =>
  z
    .string({ required_error: `${label} is required`, invalid_type_error: `${label} must be text` })
    .transform(cleanText)
    .pipe(
      z
        .string()
        .min(min, `${label} must be at least ${min} characters`)
        .max(max, `${label} must be at most ${max} characters`),
    );

const optionalText = (max, label) =>
  z
    .union([z.string(), z.null()])
    .optional()
    .transform((v) => (v === undefined ? undefined : cleanText(v) || null))
    .refine((v) => v === undefined || v === null || v.length <= max, `${label} must be at most ${max} characters`);

const landlineNumber = z
  .union([z.string(), z.number()], { required_error: 'Landline number is required' })
  .transform((v) => normalizeLandline(v))
  .refine(isValidLandline, 'Landline number must contain 6 to 15 digits (spaces and dashes are allowed)');

const mobileNumber = z
  .union([z.string(), z.number()], { required_error: 'Mobile number is required' })
  .transform((v) => normalizeMobile(v))
  .refine((v) => v !== null, 'Enter a valid 10-digit Indian mobile number');

const complaintNumber = z
  .string({ required_error: 'Complaint ID is required' })
  .transform((v) => v.trim().toUpperCase())
  .refine((v) => /^RLY-CMP-\d{4}-\d{4,}$/.test(v), 'Complaint ID must look like RLY-CMP-2026-0001');

const uuidParam = z.object({ id: z.string().uuid('Invalid id') });

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
};

const booleanish = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0', 'yes', 'no'])])
  .transform((v) => v === true || v === 'true' || v === '1' || v === 'yes');

/** Optional coordinate: '' / null -> null, else a number within [min, max]. */
const coordinate = (min, max, label) =>
  z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === null || String(v).trim() === '' ? null : Number(v)))
    .refine((v) => v === undefined || v === null || (Number.isFinite(v) && v >= min && v <= max), `${label} must be between ${min} and ${max}`);

module.exports = {
  coordinate,
  text,
  optionalText,
  landlineNumber,
  mobileNumber,
  complaintNumber,
  uuidParam,
  pagination,
  booleanish,
};
