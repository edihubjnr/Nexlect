import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

const fifteenMinutes = 15 * 60 * 1000;
const testClientKey = 'nexlect-vitest-client';

/**
 * Creates a rate limiter for authentication endpoints.
 *
 * Standard rate-limit headers are enabled.
 * Legacy X-RateLimit headers are disabled.
 *
 * In tests, requests share a predictable client key so that
 * the test setup can reset their counters between test cases.
 */
function createAuthRateLimiter(limit: number, message: string) {
  return rateLimit({
    windowMs: fifteenMinutes,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,

    keyGenerator: (req) =>
      process.env.NODE_ENV === 'test' ? testClientKey : ipKeyGenerator( String(req.ip)),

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

/**
 * Resets authentication rate-limit counters between integration tests.
 * Does nothing outside the test environment.
 */
export function resetAuthRateLimitsForTests(): void {
  if (process.env.NODE_ENV !== 'test') {
    return;
  }

  const limiters = [
    registrationLimiter,
    loginLimiter,
    emailVerificationLimiter,
    resendVerificationLimiter,
    refreshLimiter,
    oauthInitiationLimiter,
  ];

  for (const limiter of limiters) {
    limiter.resetKey(testClientKey);
  }
}
