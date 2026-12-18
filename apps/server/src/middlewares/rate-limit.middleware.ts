import { rateLimit } from 'express-rate-limit';

const fifteenMinutes = 15 * 60 * 1000;

/**
 * Creates a rate limiter for authentication endpoints.
 *
 * Standard rate-limit headers are enabled.
 * Legacy X-RateLimit headers are disabled.
 */
function createAuthRateLimiter(limit: number, message: string) {
  return rateLimit({
    windowMs: fifteenMinutes,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      success: false,
      status: 'fail',
      message,
    },
  });
}

export const registrationLimiter = createAuthRateLimiter(
  5,
  'Too many registration attempts. Please try again later.',
);

export const loginLimiter = createAuthRateLimiter(
  5,
  'Too many login attempts. Please try again later.',
);

export const emailVerificationLimiter = createAuthRateLimiter(
  10,
  'Too many email verification attempts. Please try again later.',
);

export const resendVerificationLimiter = createAuthRateLimiter(
  3,
  'Too many verification email requests. Please try again later.',
);

export const refreshLimiter = createAuthRateLimiter(
  10,
  'Too many session refresh attempts. Please try again later.',
);

export const oauthInitiationLimiter = createAuthRateLimiter(
  10,
  'Too many authentication attempts. Please try again later.',
);
