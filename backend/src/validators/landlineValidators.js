const { z } = require('zod');
const { text, optionalText, landlineNumber, pagination, booleanish } = require('./common');

const status = z.enum(['ACTIVE', 'INACTIVE'], { errorMap: () => ({ message: 'Status must be ACTIVE or INACTIVE' }) });

const landlineFields = {
  landlineNumber,
  department: text(2, 120, 'Department'),
  officeName: text(2, 160, 'Office name'),
  railwayDivision: text(2, 120, 'Railway division'),
  location: text(2, 200, 'Location'),
  section: optionalText(160, 'Section/building'),
  operationalStatus: status.default('ACTIVE'),
  isPublic: booleanish.default(true),
};

const createLandlineSchema = z.object(landlineFields).strict();

const updateLandlineSchema = z
  .object({
    landlineNumber: landlineFields.landlineNumber.optional(),
    department: landlineFields.department.optional(),
    officeName: landlineFields.officeName.optional(),
    railwayDivision: landlineFields.railwayDivision.optional(),
    location: landlineFields.location.optional(),
    section: landlineFields.section,
    operationalStatus: status.optional(),
    isPublic: booleanish.optional(),
  })
  .strict()
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'No fields to update');

const statusSchema = z.object({ operationalStatus: status }).strict();

const listLandlinesQuery = z.object({
  ...pagination,
  q: z.string().trim().max(100).optional(),
  status: status.optional(),
  division: z.string().trim().max(120).optional(),
  department: z.string().trim().max(120).optional(),
  sortBy: z.enum(['landlineNumber', 'officeName', 'railwayDivision', 'createdAt', 'updatedAt']).default('updatedAt'),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
});

const duplicateQuery = z.object({
  number: landlineNumber,
  excludeId: z.string().uuid().optional(),
});

const importQuery = z.object({
  mode: z.enum(['skip', 'upsert']).default('skip'),
});

module.exports = {
  landlineFields,
  createLandlineSchema,
  updateLandlineSchema,
  statusSchema,
  listLandlinesQuery,
  duplicateQuery,
  importQuery,
};
