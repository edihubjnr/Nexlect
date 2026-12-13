
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/app-error.js';

import {
  generateAccessToken,
  generateRefreshToken,
  getExpirationDate,
  hashToken,
} from '../../utils/token.util.js';

type RefreshResult = {
  accessToken: string;
  refreshToken: string;
};

export async function rotateRefreshToken(
  rawRefreshToken: string,
): Promise<RefreshResult> {
  const tokenHash = hashToken(rawRefreshToken);
  const now = new Date();

  const outcome = await prisma.$transaction(async (tx) => {
    // Lock the presented session row until this transaction completes.
    const lockedSessions = await tx.$queryRaw<
      Array<{
        id: string;
        userId: string;
        familyId: string;
        refreshTokenHash: string;
        expiresAt: Date;
        revokedAt: Date | null;
      }>
    >`
      SELECT
        "id",
        "userId",
        "familyId",
        "refreshTokenHash",
        "expiresAt",
        "revokedAt"
      FROM "AuthSession"
      WHERE "refreshTokenHash" = ${tokenHash}
      FOR UPDATE
    `;

    const session = lockedSessions[0];

    if (!session) {
      return { status: 'invalid' as const };
    }

    if (session.revokedAt) {
      await tx.authSession.updateMany({
        where: {
          familyId: session.familyId,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });

      return { status: 'reuse' as const };
    }

    if (session.expiresAt <= now) {
      return { status: 'invalid' as const };
    }

    const user = await tx.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        role: true,
        emailVerified: true,
      },
    });

    if (!user || !user.emailVerified) {
      await tx.authSession.updateMany({
        where: {
          familyId: session.familyId,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });

      return { status: 'invalid' as const };
    }

    const newRefreshToken = generateRefreshToken();

    const accessToken = generateAccessToken({
      id: user.id,
      role: user.role,
    });

    await tx.authSession.update({
      where: { id: session.id },
      data: { revokedAt: now },
    });

    await tx.authSession.create({
      data: {
        userId: user.id,
        familyId: session.familyId,
        refreshTokenHash: hashToken(newRefreshToken),
        expiresAt: getExpirationDate(env.JWT_REFRESH_EXPIRES_IN),
      },
    });

    return {
      status: 'success' as const,
      accessToken,
      refreshToken: newRefreshToken,
    };
  });

  if (outcome.status === 'reuse') {
    throw new AppError(
      'Refresh token reuse detected. Please sign in again.',
      401,
    );
  }

  if (outcome.status === 'invalid') {
    throw new AppError('Invalid or expired refresh token.', 401);
  }

  return {
    accessToken: outcome.accessToken,
    refreshToken: outcome.refreshToken,
  };
}
