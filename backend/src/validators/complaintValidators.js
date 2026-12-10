const { z } = require('zod');
const { text, optionalText, landlineNumber, mobileNumber, complaintNumber, pagination } = require('./common');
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
});

const updateComplaintSchema = z
  .object({
    status: status.optional(),
    internalRemarks: optionalText(2000, 'Internal remarks'),
    resolutionRemarks: optionalText(2000, 'Resolution remarks'),
    rejectionReason: optionalText(1000, 'Rejection reason'),
  })
  .strict()
  .refine(
    (v) => v.status || v.internalRemarks || v.resolutionRemarks || v.rejectionReason,
    'Provide a new status or at least one remark',
  )
  .refine((v) => v.status !== 'REJECTED' || (v.rejectionReason && v.rejectionReason.length >= 5), {
    message: 'A rejection reason (at least 5 characters) is required to reject a complaint',
    path: ['rejectionReason'],
  });

const requestOtpSchema = z.object({ complaintNumber, mobileNumber });

const verifyOtpSchema = z.object({
  complaintNumber,
  mobileNumber,
  otp: z
    .string({ required_error: 'OTP is required' })
    .trim()
    .regex(/^\d{6}$/, 'OTP must be 6 digits'),
});

module.exports = {
  createComplaintSchema,
  listComplaintsQuery,
  updateComplaintSchema,
  requestOtpSchema,
  verifyOtpSchema,
};
