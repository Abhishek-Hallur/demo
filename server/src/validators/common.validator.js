import { z } from 'zod';

export const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const objectIdSchema = z
  .string()
  .regex(objectIdRegex, 'Must be a valid MongoDB ObjectId');

export const idParamSchema = z.object({
  id: objectIdSchema
});

export const baseListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  sort: z.string().trim().max(50).optional()
});
