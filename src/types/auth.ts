import { z } from 'zod';
import { hasEmoji } from '@/lib/utils';

/**
 * Prisma User Schema Definition
 * Mirrors sagana-backend Prisma model User
 */
export const userSchema = z.object({
  id: z.string(), // Clerk User ID (user_2bX...)
  firstName: z.string().nullable().optional(),
  lastName: z.string().nullable().optional(),
  fullName: z.string().nullable(),
  email: z.string().email('Invalid email address'),
  contactNumber: z.string().nullable().optional(),
  barangayId: z.string().nullable().optional(),
  verificationStatus: z.enum(['verified', 'unverified', 'rejected']).optional(),
  status: z.enum(['active', 'suspended']).or(z.string()).optional(),
  role: z.string().optional(),
  barangay: z.union([
    z.string(),
    z.object({ id: z.string(), name: z.string() })
  ]).nullable().optional(),
  birthday: z.string().nullable().optional(),
  createdAt: z.string().or(z.date()).optional(),
  updatedAt: z.string().or(z.date()).optional(),
});

export type User = z.infer<typeof userSchema>;

/**
 * Update Profile DTO Schema
 * Matches backend UpdateProfileDto
 */
export const updateProfileSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(2, 'First name must be at least 2 characters')
    .refine((v) => !hasEmoji(v), 'Emojis are not allowed')
    .optional(),
  lastName: z
    .string()
    .trim()
    .min(2, 'Last name must be at least 2 characters')
    .refine((v) => !hasEmoji(v), 'Emojis are not allowed')
    .optional(),
  birthday: z
    .string()
    .trim()
    .optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

/**
 * Sign In Form Schema
 */
export const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Please enter a valid email address'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters'),
});

export type SignInInput = z.infer<typeof signInSchema>;

/**
 * Sign Up Form Schema
 */
export const signUpSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters'),
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Please enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters'),
  contactNumber: z
    .string()
    .trim()
    .optional(),
  barangay: z
    .string()
    .trim()
    .optional(),
  birthday: z
    .string()
    .trim()
    .optional(),
});

export type SignUpInput = z.infer<typeof signUpSchema>;

/**
 * Email Verification Code Schema
 */
export const verifyCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .length(6, 'Verification code must be exactly 6 digits'),
});

export type VerifyCodeInput = z.infer<typeof verifyCodeSchema>;

/**
 * Password Reset Request Schema
 */
export const resetPasswordRequestSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Please enter a valid email address'),
});

export type ResetPasswordRequestInput = z.infer<typeof resetPasswordRequestSchema>;

/**
 * Password Reset Confirm Schema
 */
export const resetPasswordConfirmSchema = z.object({
  code: z
    .string()
    .trim()
    .length(6, 'Reset code must be exactly 6 digits'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters'),
});

export type ResetPasswordConfirmInput = z.infer<typeof resetPasswordConfirmSchema>;
