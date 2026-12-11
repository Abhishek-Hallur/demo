import dotenv from 'dotenv';
import { createHmac } from 'node:crypto';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z.string().trim().min(1).optional(),
  MONGODB_URI: z.string().trim().min(1).optional(),
  CLIENT_URL: z.string().url('CLIENT_URL must be a valid URL').default('http://localhost:5173'),
  JWT_ACCESS_SECRET: z.string().min(16).optional(),
  JWT_REFRESH_SECRET: z.string().min(16).optional(),
  JWT_SECRET: z.string().min(16).optional(),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true')
}).superRefine((values, ctx) => {
  if (!values.MONGO_URI && !values.MONGODB_URI) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['MONGO_URI'], message: 'MONGO_URI is required' });
  }
  if (!values.JWT_ACCESS_SECRET && !values.JWT_SECRET) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['JWT_ACCESS_SECRET'], message: 'JWT_ACCESS_SECRET is required' });
  }
  if (!values.JWT_REFRESH_SECRET && !values.JWT_SECRET) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['JWT_REFRESH_SECRET'], message: 'JWT_REFRESH_SECRET is required' });
  }
}).transform((values) => ({
  ...values,
  MONGO_URI: values.MONGO_URI || values.MONGODB_URI,
  JWT_ACCESS_SECRET: values.JWT_ACCESS_SECRET || values.JWT_SECRET,
  // Keep older deployments working while deriving a separate key for refresh tokens.
  JWT_REFRESH_SECRET: values.JWT_REFRESH_SECRET || createHmac('sha256', values.JWT_SECRET || '')
    .update('SafeRoad refresh token signing key')
    .digest('hex')
}));

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  cookieSecure: parsed.data.NODE_ENV === 'production' ? true : Boolean(parsed.data.COOKIE_SECURE)
};
