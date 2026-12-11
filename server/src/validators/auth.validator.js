import { z } from 'zod';
import { formatIndianMobile } from '../utils/indianPhone.js';

export const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be under 72 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  password: strongPasswordSchema,
  phone: z.string().trim().max(30).transform(formatIndianMobile).refine(Boolean, 'Enter a valid 10-digit Indian mobile number'),
  applicantType: z.enum(['school_parent', 'college_student']),
  studentCode: z.string().trim().toUpperCase().min(2).max(24),
  relationshipToStudent: z.string().trim().max(40).optional().default(''),
  consent: z.literal(true, { errorMap: () => ({ message: 'Consent is required to submit this registration' }) })
}).superRefine((data, ctx) => {
  if (data.applicantType === 'school_parent' && data.relationshipToStudent.length < 2) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['relationshipToStudent'], message: 'Enter your relationship to the student' });
  }
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required')
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(30).optional()
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: strongPasswordSchema
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase()
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Reset token is required'),
  newPassword: strongPasswordSchema
});
