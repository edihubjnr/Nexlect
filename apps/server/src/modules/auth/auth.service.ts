import { randomBytes } from 'node:crypto';

import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/app-error.js';
import { hashPassword, verifyPassword } from '../../utils/password.util.js';
import {
  generateAccessToken,
  generateRefreshToken,
  generateSessionFamilyId,
  getExpirationDate,
  hashToken,
} from '../../utils/token.util.js';
import { sendVerificationEmail } from '../../services/email.service.js';

import type { RegisterInput } from './auth.types.js';

const verificationTokenExpiry = env.EMAIL_VERIFICATION_EXPIRES_IN;

/**
 * Creates an email verification token.
 *
 * Only the hash is persisted in the database.
 */
async function createVerificationToken(userId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');

  await prisma.emailVerificationToken.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt: getExpirationDate(verificationTokenExpiry),
    },
  });

  return token;
}

/**
 * Registers a student account and sends an email verification link.
 */
export async function register(input: RegisterInput) {
  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [{ email: input.email }, { studentId: input.studentId }],
    },
    select: {
      id: true,
    },
  });

  if (existingUser) {
    throw new AppError('An account with these details already exists.', 409);
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
    data: {
      firstName: input.firstName,
      lastName: input.lastName,
      studentId: input.studentId,
      email: input.email,
      department: input.department,
      passwordHash,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      studentId: true,
      department: true,
      emailVerified: true,
      role: true,
      createdAt: true,
    },
  });

  const token = await createVerificationToken(user.id);

  const verificationUrl = new URL('/verify-email', env.CLIENT_URL);
  verificationUrl.searchParams.set('token', token);

  try {
    await sendVerificationEmail({
      email: user.email,
      firstName: user.firstName,
      verificationUrl: verificationUrl.toString(),
    });
  } catch (error) {
    await prisma.$transaction([
      prisma.emailVerificationToken.deleteMany({
        where: { userId: user.id },
      }),
      prisma.user.delete({
        where: { id: user.id },
      }),
    ]);

    throw error;
  }

  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    emailVerified: user.emailVerified,
  };
}

/**
 * Verifies a user's email using a one-time token.
 */
export async function verifyEmail(token: string) {
  const tokenHash = hashToken(token);

  const verificationToken = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash },
  });

  if (!verificationToken || verificationToken.usedAt || verificationToken.expiresAt <= new Date()) {
    throw new AppError('Invalid or expired verification link.', 400);
  }

  await prisma.$transaction(async (transaction) => {
    const result = await transaction.emailVerificationToken.updateMany({
      where: {
        id: verificationToken.id,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: {
        usedAt: new Date(),
      },
    });

    if (result.count !== 1) {
      throw new AppError('Invalid or expired verification link.', 400);
    }

    await transaction.user.update({
      where: { id: verificationToken.userId },
      data: { emailVerified: true },
    });

    await transaction.emailVerificationToken.deleteMany({
      where: {
        userId: verificationToken.userId,
        id: { not: verificationToken.id },
      },
    });
  });

  return { verified: true };
}

/**
 * Resends an email verification link.
 *
 * Returns the same result whether an account exists or not,
 * helping prevent email address enumeration.
 */
export async function resendVerificationEmail(email: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      firstName: true,
      email: true,
      emailVerified: true,
    },
  });

  if (!user || user.emailVerified) {
    return { message: 'If the account requires verification, an email will be sent.' };
  }

  const token = randomBytes(32).toString('base64url');

  await prisma.$transaction([
    prisma.emailVerificationToken.deleteMany({
      where: { userId: user.id },
    }),
    prisma.emailVerificationToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: getExpirationDate(verificationTokenExpiry),
      },
    }),
  ]);

  const verificationUrl = new URL('/verify-email', env.CLIENT_URL);
  verificationUrl.searchParams.set('token', token);

  await sendVerificationEmail({
    email: user.email,
    firstName: user.firstName,
    verificationUrl: verificationUrl.toString(),
  });

  return {
    message: 'If the account requires verification, an email will be sent.',
  };
}

/**
 * Authenticates a user using email and password.
 *
 * Creates a database-backed refresh session and
 * returns tokens for the controller to set as cookies.
 */
export async function login(input: {
  email: string;
  password: string;
}) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      role: true,
      passwordHash: true,
      emailVerified: true,
    },
  });

  if (!user || !user.passwordHash) {
    throw new AppError('Invalid email or password.', 401);
  }

  const passwordMatches = await verifyPassword(
    input.password,
    user.passwordHash,
  );

  if (!passwordMatches) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.emailVerified) {
    throw new AppError('Please verify your email address before signing in.', 403);
  }

  const accessToken = generateAccessToken({
    id: user.id,
    role: user.role,
  });

  const refreshToken = generateRefreshToken();

await prisma.authSession.create({
  data: {
    userId: user.id,
    familyId: generateSessionFamilyId(),
    refreshTokenHash: hashToken(refreshToken),
    expiresAt: getExpirationDate(env.JWT_REFRESH_EXPIRES_IN),
  },
});

  return {
    user: {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
    },
    accessToken,
    refreshToken,
  };
}

/**
 * Rotates a refresh token.
 *
 * The previous session is revoked before a replacement
 * session is created.
 */
export async function refreshSession(rawRefreshToken: string) {
  const tokenHash = hashToken(rawRefreshToken);
  const now = new Date();

  const session = await prisma.authSession.findUnique({
    where: { refreshTokenHash: tokenHash },
    include: {
      user: {
        select: {
          id: true,
          role: true,
        },
      },
    },
  });

  if (
    !session ||
    session.revokedAt ||
    session.expiresAt <= now
  ) {
    throw new AppError('Invalid or expired refresh token.', 401);
  }

  const newRefreshToken = generateRefreshToken();

  const accessToken = generateAccessToken({
    id: session.user.id,
    role: session.user.role,
  });

  const newSessionExpiry = getExpirationDate(
    env.JWT_REFRESH_EXPIRES_IN,
  );

  await prisma.$transaction(async (transaction) => {
    const revoked = await transaction.authSession.updateMany({
      where: {
        id: session.id,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: {
        revokedAt: now,
      },
    });

    if (revoked.count !== 1) {
      throw new AppError('Invalid or expired refresh token.', 401);
    }

    await transaction.authSession.create({
      data: {
        userId: session.user.id,
        familyId: generateSessionFamilyId(),
        refreshTokenHash: hashToken(newRefreshToken),
        expiresAt: newSessionExpiry,
      },
    });
  });

  return {
    accessToken,
    refreshToken: newRefreshToken,
  };
}

/**
 * Revokes the current refresh session.
 */
export async function logout(rawRefreshToken?: string) {
  if (!rawRefreshToken) {
    return;
  }

  await prisma.authSession.updateMany({
    where: {
      refreshTokenHash: hashToken(rawRefreshToken),
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}


/**
 * Sends a fresh verification email for an existing account.
 *
 * Used by social registration when the provider does not
 * supply an explicitly verified email claim.
 */
export async function sendAccountVerificationEmail(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      firstName: true,
      email: true,
      emailVerified: true,
    },
  });

  if (!user || user.emailVerified) {
    return;
  }

  const token = await createVerificationToken(user.id);

  const verificationUrl = new URL('/verify-email', env.CLIENT_URL);
  verificationUrl.searchParams.set('token', token);

  await sendVerificationEmail({
    email: user.email,
    firstName: user.firstName,
    verificationUrl: verificationUrl.toString(),
  });
}
