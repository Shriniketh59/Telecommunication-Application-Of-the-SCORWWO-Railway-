const { z } = require('zod');
const { text, optionalText } = require('./common');

// Accepts ["0866","08662"] or "0866, 08662". Digits only, 2-15 long, max 50.
const prefixes = z
  .union([z.array(z.string()), z.string()])
  .optional()
  .transform((v) =>
    v === undefined
      ? undefined
      : (Array.isArray(v) ? v : v.split(/[,\s]+/))
          .map((p) => p.replace(/[\s\-()]/g, ''))
          .filter(Boolean),
  )
  .refine((v) => v === undefined || (v.length <= 50 && v.every((p) => /^\d{2,15}$/.test(p))), 'Number prefixes must be 2–15 digits each (max 50)');

const optionalDate = z
  .union([z.string(), z.null()])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === null || !v.trim() ? null : new Date(v)))
  .refine((v) => v == null || !Number.isNaN(v.getTime()), 'Invalid date');

const createOutageSchema = z
  .object({
    title: text(3, 200, 'Title'),
    details: optionalText(2000, 'Details'),
    railwayDivision: optionalText(120, 'Division'),
    numberPrefixes: prefixes,
    expectedRestoreAt: optionalDate,
  })
  .strict();

const updateOutageSchema = createOutageSchema
  .partial()
  .extend({ status: z.enum(['ACTIVE', 'RESOLVED']).optional() })
  .strict();

module.exports = { createOutageSchema, updateOutageSchema };
