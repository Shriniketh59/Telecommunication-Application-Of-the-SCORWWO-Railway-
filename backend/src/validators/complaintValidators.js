const { z } = require('zod');
const { text, optionalText, landlineNumber, mobileNumber, complaintNumber, pagination, booleanish } = require('./common');
const { COMPLAINT_CATEGORIES, COMPLAINT_STATUSES } = require('../config/constants');

const category = z.enum(Object.keys(COMPLAINT_CATEGORIES), {
  errorMap: () => ({ message: 'Select a valid complaint category' }),
});
const status = z.enum(Object.keys(COMPLAINT_STATUSES), {
  errorMap: () => ({ message: 'Invalid complaint status' }),
});

const createComplaintSchema = z.object({
  landlineNumber,
  mobileNumber,
  complaintCategory: category,
  description: text(10, 2000, 'Description'),
});

const listComplaintsQuery = z.object({
  ...pagination,
  q: z.string().trim().max(60).optional(),
  status: status.optional(),
  category: category.optional(),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
  assigned: z.enum(['me', 'unassigned']).optional(),
  overdue: booleanish.optional(),
});

const updateComplaintSchema = z
  .object({
    status: status.optional(),
    internalRemarks: optionalText(2000, 'Internal remarks'),
    resolutionRemarks: optionalText(2000, 'Resolution remarks'),
    rejectionReason: optionalText(1000, 'Rejection reason'),
    assignedToId: z
      .union([z.string().uuid('Invalid assignee'), z.literal(''), z.null()])
      .optional()
      .transform((v) => (v === '' ? null : v)),
    dueAt: z
      .union([z.string(), z.null()])
      .optional()
      .transform((v) => (v === undefined ? undefined : v === null || !v.trim() ? null : new Date(v)))
      .refine((v) => v == null || !Number.isNaN(v.getTime()), 'Invalid due date'),
  })
  .strict()
  .refine(
    (v) => v.status || v.internalRemarks || v.resolutionRemarks || v.rejectionReason || v.assignedToId !== undefined || v.dueAt !== undefined,
    'Provide a new status, an assignment, a due date or at least one remark',
  )
  .refine((v) => v.status !== 'REJECTED' || (v.rejectionReason && v.rejectionReason.length >= 5), {
    message: 'A rejection reason (at least 5 characters) is required to reject a complaint',
    path: ['rejectionReason'],
  });

const trackSchema = z.object({ landlineNumber, mobileNumber, complaintNumber: complaintNumber.optional() });

const requestOtpSchema = z.object({ complaintNumber, mobileNumber });

const verifyOtpSchema = z.object({
  complaintNumber,
  mobileNumber,
  otp: z
    .string({ required_error: 'OTP is required' })
    .trim()
    .regex(/^\d{6}$/, 'OTP must be 6 digits'),
});

const feedbackSchema = z
  .object({
    rating: z.coerce.number().int().min(1, 'Choose a rating from 1 to 5').max(5, 'Choose a rating from 1 to 5'),
    comment: optionalText(1000, 'Comment'),
  })
  .strict();

module.exports = {
  feedbackSchema,
  createComplaintSchema,
  listComplaintsQuery,
  updateComplaintSchema,
  trackSchema,
  requestOtpSchema,
  verifyOtpSchema,
};
