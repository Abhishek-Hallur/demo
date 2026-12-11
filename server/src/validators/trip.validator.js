import { z } from 'zod';
import { baseListQuerySchema, objectIdSchema } from './common.validator.js';

export const tripListQuerySchema = baseListQuerySchema.extend({
  status: z.enum(['scheduled', 'in_progress', 'delayed', 'completed', 'cancelled']).optional(),
  busId: objectIdSchema.optional(),
  driverId: objectIdSchema.optional()
});

export const createTripSchema = z.object({
  busId: objectIdSchema,
  routeId: objectIdSchema,
  driverId: objectIdSchema.optional(),
  scheduledStartAt: z.coerce.date().optional()
});

export const simulateStepSchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  speedKmh: z.coerce.number().min(0).max(140).optional(),
  advanceStop: z.boolean().optional().default(false)
});

export const delayTripSchema = z.object({
  delayMinutes: z.coerce.number().int().min(1).max(240),
  delayReason: z.string().trim().min(3).max(240)
});

export const checkinParamsSchema = z.object({
  id: objectIdSchema,
  studentId: objectIdSchema
});

export const updateCheckinSchema = z.object({
  status: z.enum(['pending', 'picked_up', 'dropped_off', 'absent'])
});
