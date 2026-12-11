import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

dotenv.config({
  path: fileURLToPath(new URL('../../../../.env', import.meta.url)),
});

const durationSchema = z
  .string()
  .regex(/^[1-9]\d*[smhd]$/, 'Duration must use seconds, minutes, hours or days (e.g. 15m, 7d).');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  DATABASE_URL: z.string().url(),
  
  // Email delivery configuration
  EMAIL_HOST: z.string().default(''),
  EMAIL_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  EMAIL_SECURE: z.stringbool().default(false),
  EMAIL_USER: z.string().default(''),
  EMAIL_PASSWORD: z.string().default(''),
  EMAIL_FROM: z.string().min(1).default('Nexlect <no-reply@nexlect.local>'),

  // JWT configuration
  JWT_SECRET: z.string().min(64, 'JWT_SECRET must contain at least 64 characters.'),
  JWT_EXPIRES_IN: durationSchema.default('15m'),
  JWT_REFRESH_EXPIRES_IN: durationSchema.default('7d'),
  JWT_ISSUER: z.string().min(1).default('nexlect-api'),
  JWT_AUDIENCE: z.string().min(1).default('nexlect-client'),

  // Authentication URLs
  GOOGLE_CALLBACK_URL: z.string().url(),
  MICROSOFT_CALLBACK_URL: z.string().url(),
  AUTH_SUCCESS_REDIRECT_URL: z.string().url(),

  // Email verification
  EMAIL_VERIFICATION_EXPIRES_IN: durationSchema.default('15m'),

  // Google OAuth
  GOOGLE_CLIENT_ID: z.string().default(''),
  GOOGLE_CLIENT_SECRET: z.string().default(''),

  // Microsoft OAuth
  MICROSOFT_CLIENT_ID: z.string().default(''),
  MICROSOFT_CLIENT_SECRET: z.string().default(''),
  MICROSOFT_TENANT_ID: z.string().default('common'),
});

export const env = envSchema.parse(process.env);
