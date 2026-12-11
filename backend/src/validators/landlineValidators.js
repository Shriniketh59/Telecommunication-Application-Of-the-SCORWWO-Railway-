const { z } = require('zod');
const { text, optionalText, landlineNumber, pagination, booleanish, coordinate } = require('./common');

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
  latitude: coordinate(-90, 90, 'Latitude'),
  longitude: coordinate(-180, 180, 'Longitude'),
};

const bothOrNeither = (v) => (v.latitude == null) === (v.longitude == null);
const coordMsg = { message: 'Enter both latitude and longitude, or leave both empty', path: ['latitude'] };

const createLandlineSchema = z.object(landlineFields).strict().refine(bothOrNeither, coordMsg);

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
    latitude: landlineFields.latitude,
    longitude: landlineFields.longitude,
  })
  .strict()
  .refine((v) => (v.latitude === undefined) === (v.longitude === undefined), coordMsg)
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
