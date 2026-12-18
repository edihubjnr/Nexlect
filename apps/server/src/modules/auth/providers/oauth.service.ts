
import * as oidc from 'openid-client';
import { AuthProvider } from '../../../generated/prisma/enums.js';

import { prisma } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/app-error.js';

import {
  generateAccessToken,
  generateRefreshToken,
  getExpirationDate,
  hashToken,
  generateSessionFamilyId,
} from '../../../utils/token.util.js';

import { sendAccountVerificationEmail } from '../auth.service.js';

import {
  getOAuthCallbackUrl,
  getOAuthConfiguration,
  type OAuthProvider,
} from './oauth.provider.js';

const OAUTH_TRANSACTION_LIFETIME_MS = 10 * 60 * 1000;

type OAuthCompletionResult =
  | {
      requiresEmailVerification: true;
      user: {
        id: string;
        email: string;
      };
    }
  | {
      requiresEmailVerification: false;
      user: {
        id: string;
        firstName: string;
        lastName: string;
        email: string;
        role: import('../../../generated/prisma/enums.js').UserRole;
      };
      accessToken: string;
      refreshToken: string;
    };

function getProviderEnum(provider: OAuthProvider): AuthProvider {
  return provider === 'google' ? AuthProvider.GOOGLE : AuthProvider.MICROSOFT;
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  );
}

/**
 * Starts an OAuth authorization flow.
 */
export async function startOAuth(provider: OAuthProvider): Promise<string> {
  const configuration = await getOAuthConfiguration(provider);

  const state = oidc.randomState();
  const nonce = oidc.randomNonce();
  const codeVerifier = oidc.randomPKCECodeVerifier();

  const codeChallenge = await oidc.calculatePKCECodeChallenge(codeVerifier);

  await prisma.oAuthTransaction.create({
    data: {
      provider: getProviderEnum(provider),
      stateHash: hashToken(state),
      nonce,
      codeVerifier,
      expiresAt: new Date(Date.now() + OAUTH_TRANSACTION_LIFETIME_MS),
    },
  });

  const authorizationUrl = oidc.buildAuthorizationUrl(configuration, {
    redirect_uri: getOAuthCallbackUrl(provider),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    nonce,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  });

  return authorizationUrl.href;
}

/**
 * Completes an OAuth flow and authenticates the Nexlect user.
 */
export async function completeOAuth(
  provider: OAuthProvider,
  currentUrl: URL,
): Promise<OAuthCompletionResult> {
  const state = currentUrl.searchParams.get('state');

  if (!state) {
    throw new AppError('Invalid OAuth authentication request.', 400);
  }

  const stateHash = hashToken(state);
  const now = new Date();

  const transaction = await prisma.oAuthTransaction.findUnique({
    where: { stateHash },
  });

  if (
    !transaction ||
    transaction.provider !== getProviderEnum(provider) ||
    transaction.consumedAt ||
    transaction.expiresAt <= now
  ) {
    throw new AppError('Invalid or expired OAuth transaction.', 400);
  }

  // Atomically consume the transaction to prevent callback replay.
  const consumed = await prisma.oAuthTransaction.updateMany({
    where: {
      id: transaction.id,
      consumedAt: null,
      expiresAt: { gt: now },
    },
    data: {
      consumedAt: now,
    },
  });

  if (consumed.count !== 1) {
    throw new AppError('OAuth transaction has already been used.', 400);
  }

  const configuration = await getOAuthConfiguration(provider);

  const tokens = await oidc.authorizationCodeGrant(configuration, currentUrl, {
    expectedState: state,
    expectedNonce: transaction.nonce,
    pkceCodeVerifier: transaction.codeVerifier,
    idTokenExpected: true,
  });

  const claims = tokens.claims();

  if (!claims || typeof claims.sub !== 'string' || !claims.sub) {
    throw new AppError('The identity provider returned an invalid identity.', 401);
  }

  const providerEnum = getProviderEnum(provider);

  // Identify returning users using the provider's stable subject ID.
const existingAccount = await prisma.authAccount.findUnique({
  where: {
    provider_providerAccountId: {
      provider: providerEnum,
      providerAccountId: claims.sub,
    },
  },
  include: {
    user: true,
  },
});

  let user = existingAccount?.user;

  if (!user) {
    // A new provider identity must supply a usable email address.
    const emailValue = claims.email;

    if (typeof emailValue !== 'string' || !emailValue.includes('@')) {
      throw new AppError(
        'The identity provider did not provide a usable email address.',
        400,
      );
    }

    const email = emailValue.trim().toLowerCase();

    // Do not automatically link an existing Nexlect account by email.
    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      throw new AppError(
        'An account with this email already exists. Sign in using your existing method before linking another provider.',
        409,
      );
    }

    const fullName = typeof claims.name === 'string' ? claims.name.trim() : '';

    const firstName =
      typeof claims.given_name === 'string' && claims.given_name.trim()
        ? claims.given_name.trim()
        : fullName.split(/\s+/)[0] || 'Nexlect';

    const lastName =
      typeof claims.family_name === 'string' && claims.family_name.trim()
        ? claims.family_name.trim()
        : fullName.split(/\s+/).slice(1).join(' ') || 'User';

    // Only accept Google's explicit verified-email claim.
    // Microsoft users complete Nexlect's own email verification.
    const emailVerified = provider === 'google' && claims.email_verified === true;

    try {
      user = await prisma.user.create({
        data: {
          firstName,
          lastName,
          email,
          emailVerified,
          authAccounts: {
            create: {
              provider: providerEnum,
              providerAccountId: claims.sub,
            },
          },
        },
      });
    } catch (error) {
      if (!isUniqueConstraintError(error)) {
        throw error;
      }

      // Another callback may have created this provider identity concurrently.
      const concurrentlyCreatedAccount = await prisma.authAccount.findUnique({
        where: {
          provider_providerAccountId: {
            provider: providerEnum,
            providerAccountId: claims.sub,
          },
        },
        include: {
          user: true,
        },
      });

      if (!concurrentlyCreatedAccount) {
        throw new AppError(
          'An account with this email already exists. Sign in using your existing method before linking another provider.',
          409,
        );
      }

      user = concurrentlyCreatedAccount.user;
    }
  }

  // A provider can verify an existing Nexlect email only when the
  // returned address matches the email already stored in Nexlect.
  const returnedEmail =
    typeof claims.email === 'string' ? claims.email.trim().toLowerCase() : '';

  const trustedEmailVerification =
    provider === 'google' &&
    claims.email_verified === true &&
    returnedEmail === user.email.toLowerCase();

  if (!user.emailVerified && trustedEmailVerification) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true },
    });
  }

  if (!user.emailVerified) {
    await sendAccountVerificationEmail(user.id);

    return {
      requiresEmailVerification: true,
      user: {
        id: user.id,
        email: user.email,
      },
    };
  }

  const accessToken = generateAccessToken({
    id: user.id,
    role: user.role,
  });

  const refreshToken = generateRefreshToken();

  await prisma.authSession.create({
    data: {
      userId: user.id,
      refreshTokenHash: hashToken(refreshToken),
      expiresAt: getExpirationDate(env.JWT_REFRESH_EXPIRES_IN),
      familyId: generateSessionFamilyId(),
    },
  });

  return {
    requiresEmailVerification: false,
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

