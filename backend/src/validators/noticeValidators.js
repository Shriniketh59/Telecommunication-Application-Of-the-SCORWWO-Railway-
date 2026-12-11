const { z } = require('zod');
const { text, optionalText, pagination, booleanish } = require('./common');

const category = z.enum(['NOTICE', 'NEWS', 'CIRCULAR', 'EVENT'], { errorMap: () => ({ message: 'Choose a valid category' }) });
const status = z.enum(['DRAFT', 'PUBLISHED']);

// Absolute http(s) URL or a site-relative path like /complaint. Never javascript: etc.
const link = z
  .union([z.string(), z.null()])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === null || !v.trim() ? null : v.trim()))
  .refine((v) => v == null || /^https?:\/\/[^\s]+$/i.test(v) || /^\/[A-Za-z0-9/_\-?=&.#%]*$/.test(v), 'Link must start with http(s):// or /');

const optionalDate = z
  .union([z.string(), z.null()])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === null || !v.trim() ? null : new Date(v)))
  .refine((v) => v == null || !Number.isNaN(v.getTime()), 'Invalid date');

const noticeFields = {
  title: text(3, 200, 'Title'),
  body: text(3, 5000, 'Body'),
  category: category.default('NOTICE'),
  linkUrl: link,
  isPinned: booleanish.default(false),
  showInTicker: booleanish.default(true),
  status: status.default('DRAFT'),
  expiresAt: optionalDate,
};

const createNoticeSchema = z.object(noticeFields).strict();

const updateNoticeSchema = z
  .object({
    title: noticeFields.title.optional(),
    body: noticeFields.body.optional(),
    category: category.optional(),
    linkUrl: link,
    isPinned: booleanish.optional(),
    showInTicker: booleanish.optional(),
    status: status.optional(),
    expiresAt: optionalDate,
  })
  .strict();

const publicListQuery = z.object({
  ...pagination,
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  category: category.optional(),
});

const adminListQuery = z.object({
  ...pagination,
  status: status.optional(),
  category: category.optional(),
  q: z.string().trim().max(100).optional(),
});

module.exports = { createNoticeSchema, updateNoticeSchema, publicListQuery, adminListQuery, optionalText };
