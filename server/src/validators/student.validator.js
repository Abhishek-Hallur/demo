import { z } from 'zod';
import { baseListQuerySchema, objectIdSchema } from './common.validator.js';

const optionalId = z
  .union([objectIdSchema, z.literal(''), z.null()])
  .optional()
  .transform((v) => (v === '' ? null : v));

const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  address: z.string().trim().max(200).optional()
}).nullable().optional();

export const studentListQuerySchema = baseListQuerySchema.extend({
  routeId: objectIdSchema.optional(),
  isActive: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true'))
});

export const createStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  studentCode: z.string().trim().toUpperCase().min(2).max(24),
  grade: z.string().trim().min(1).max(20),
  guardianEmail: z.union([z.string().trim().email().toLowerCase(), z.literal('')]).optional().default(''),
  parentId: optionalId,
  routeId: optionalId,
  pickupStopId: optionalId,
  dropoffStopId: optionalId,
  pickupLocation: locationSchema,
  dropoffLocation: locationSchema,
  emergencyContact: z.object({
    name: z.string().trim().min(2).max(80),
    phone: z.string().trim().min(5).max(30),
    relation: z.string().trim().min(2).max(40)
  }),
  isActive: z.boolean().optional().default(true)
});

export const updateStudentSchema = createStudentSchema.partial();

export const updateParentChildSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  grade: z.string().trim().min(1).max(20).optional(),
  emergencyContact: z
    .object({
      name: z.string().trim().min(2).max(80),
      phone: z.string().trim().min(5).max(30),
      relation: z.string().trim().min(2).max(40)
    })
    .optional()
});
