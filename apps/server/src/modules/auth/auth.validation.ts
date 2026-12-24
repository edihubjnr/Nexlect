import { z } from 'zod';

export const registerSchema = z.object({
  firstName: z.string().trim().min(2).max(50),
  lastName: z.string().trim().min(2).max(50),
  studentId: z.string().trim().min(3).max(30),
  email: z
    .string()
    .trim()
    .email('Please provide a valid email address.')
    .max(254)
    .transform((value) => value.toLowerCase()),
  department: z.string().trim().min(2).max(100),
  password: z
    .string()
    .min(8)
    .max(128)
    .regex(/[a-z]/, 'Password must contain a lowercase letter.')
    .regex(/[A-Z]/, 'Password must contain an uppercase letter.')
    .regex(/[0-9]/, 'Password must contain a number.'),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(1, 'Verification token is required.'),
});

export const resendVerificationSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1, 'Password is required.'),
});

export type RegisterSchema = z.infer<typeof registerSchema>;
export type VerifyEmailSchema = z.infer<typeof verifyEmailSchema>;
export type LoginSchema = z.infer<typeof loginSchema>;


const mobileRefreshTokenSchema = z
  .string()
  .min(32, 'Refresh token is required.')
  .max(256, 'Invalid refresh token.')
  .regex(/^[A-Za-z0-9_-]+$/, 'Invalid refresh token.');

export const mobileRefreshSchema = z.object({
  refreshToken: mobileRefreshTokenSchema,
});

export const mobileLogoutSchema = z.object({
  refreshToken: mobileRefreshTokenSchema,
});
