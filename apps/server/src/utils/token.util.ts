import { createHash, randomBytes, randomUUID } from 'node:crypto';
import jwt, { type JwtPayload } from 'jsonwebtoken';

import { env } from '../config/env.js';
import { AppError } from './app-error.js';
import type { UserRole } from '../generated/prisma/enums.js';

type AccessTokenUser = {
  id: string;
  role: UserRole;
};

export interface AccessTokenPayload extends JwtPayload {
  sub: string;
  role: UserRole;
  tokenUse: 'access';
}

const durationMultipliers: Record<string, number> = {
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

/**
 * Converts a duration string into milliseconds.
 *
 * Examples:
 * 15m = 900000 milliseconds
 * 7d  = 604800000 milliseconds
 */
export function durationToMilliseconds(duration: string): number {
  const match = /^([1-9]\d*)([smhd])$/.exec(duration);

  if (!match) {
    throw new Error(`Invalid duration format: ${duration}`);
  }

  const amount = Number(match[1]);
  const unit = match[2];

  return amount * durationMultipliers[unit];
}

/**
 * Calculates an expiration date from a duration string.
 */
export function getExpirationDate(duration: string): Date {
  return new Date(Date.now() + durationToMilliseconds(duration));
}

/**
 * Generates a signed JWT access token.
 */
export function generateAccessToken(user: AccessTokenUser): string {
  return jwt.sign(
    {
      role: user.role,
      tokenUse: 'access',
    },
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      subject: user.id,
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      expiresIn: durationToMilliseconds(env.JWT_EXPIRES_IN) / 1000,
    },
  );
}

/**
 * Verifies an access token and returns its validated payload.
 */
export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });

    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof decoded.sub !== 'string' ||
      decoded.tokenUse !== 'access' ||
      !['STUDENT', 'ADMIN'].includes(decoded.role as string)
    ) {
      throw new AppError('Invalid authentication token.', 401);
    }

    return decoded as AccessTokenPayload;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError('Invalid or expired authentication token.', 401);
  }
}

/**
 * Generates a cryptographically secure refresh token.
 *
 * The raw token is returned only once.
 * Store its SHA-256 hash in the database.
 */
export function generateRefreshToken(): string {
  return randomBytes(64).toString('base64url');
}

/**
 * Creates a SHA-256 hash of a token.
 *
 * Used for refresh tokens and email verification tokens.
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Generates a unique identifier for a refresh-token session family.
 */
export function generateSessionFamilyId(): string {
  return randomUUID();
}
