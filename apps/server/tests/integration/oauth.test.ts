import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const oidcMocks = vi.hoisted(() => ({
  claims: {
    value: {
      sub: 'google-user-123',
      email: 'student@example.com',
      email_verified: true,
      given_name: 'Edwin',
      family_name: 'Ashley',
      name: 'Edwin Ashley',
    } as Record<string, unknown>,
  },

  discovery: vi.fn(async () => ({ mockedConfiguration: true })),

  randomState: vi.fn(() => 'oauth-test-state'),
  randomNonce: vi.fn(() => 'oauth-test-nonce'),
  randomPKCECodeVerifier: vi.fn(() => 'oauth-test-verifier'),

  calculatePKCECodeChallenge: vi.fn(async () => 'oauth-test-challenge'),

  buildAuthorizationUrl: vi.fn((_configuration: unknown, params: Record<string, string>) => {
    const url = new URL('https://identity.example.com/authorize');

    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }

    return url;
  }),

  authorizationCodeGrant: vi.fn(async () => ({
    claims: () => oidcMocks.claims.value,
  })),
}));

const { sendVerificationEmail } = vi.hoisted(() => ({
  sendVerificationEmail: vi.fn(
    async (_input: { email: string; firstName: string; verificationUrl: string }) => undefined,
  ),
}));

vi.mock('openid-client', () => ({
  discovery: oidcMocks.discovery,
  randomState: oidcMocks.randomState,
  randomNonce: oidcMocks.randomNonce,
  randomPKCECodeVerifier: oidcMocks.randomPKCECodeVerifier,
  calculatePKCECodeChallenge: oidcMocks.calculatePKCECodeChallenge,
  buildAuthorizationUrl: oidcMocks.buildAuthorizationUrl,
  authorizationCodeGrant: oidcMocks.authorizationCodeGrant,
}));

vi.mock('../../src/services/email.service.js', () => ({
  sendVerificationEmail,
}));

import app from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { AuthProvider } from '../../src/generated/prisma/enums.js';

type OAuthProvider = 'google' | 'microsoft';

async function beginOAuth(provider: OAuthProvider): Promise<string> {
  const response = await request(app).get(`/api/v1/auth/${provider}`).expect(302);

  const authorizationUrl = new URL(response.headers.location as string);
  const state = authorizationUrl.searchParams.get('state');

  if (!state) {
    throw new Error('OAuth authorization URL did not contain state.');
  }

  return state;
}

function completeOAuth(provider: OAuthProvider, state: string) {
  return request(app).get(`/api/v1/auth/${provider}/callback`).query({
    code: 'oauth-test-code',
    state,
  });
}

describe('OAuth authentication', () => {
  beforeEach(() => {
    oidcMocks.claims.value = {
      sub: 'google-user-123',
      email: 'student@example.com',
      email_verified: true,
      given_name: 'Edwin',
      family_name: 'Ashley',
      name: 'Edwin Ashley',
    };

    sendVerificationEmail.mockClear();
  });

  describe('OAuth authorization initiation', () => {
    it('should initiate Google authentication', async () => {
      const response = await request(app).get('/api/v1/auth/google').expect(302);

      const authorizationUrl = new URL(response.headers.location as string);

      expect(authorizationUrl.origin).toBe('https://identity.example.com');
      expect(authorizationUrl.searchParams.get('response_type')).toBe('code');
      expect(authorizationUrl.searchParams.get('scope')).toBe('openid email profile');
      expect(authorizationUrl.searchParams.get('state')).toBe('oauth-test-state');
      expect(authorizationUrl.searchParams.get('nonce')).toBe('oauth-test-nonce');
      expect(authorizationUrl.searchParams.get('code_challenge')).toBe('oauth-test-challenge');
      expect(authorizationUrl.searchParams.get('code_challenge_method')).toBe('S256');

      const transaction = await prisma.oAuthTransaction.findFirst({
        where: {
          provider: AuthProvider.GOOGLE,
        },
      });

      expect(transaction).not.toBeNull();
      expect(transaction?.consumedAt).toBeNull();
    });

    it('should initiate Microsoft authentication', async () => {
      const response = await request(app).get('/api/v1/auth/microsoft').expect(302);

      const authorizationUrl = new URL(response.headers.location as string);

      expect(authorizationUrl.searchParams.get('response_type')).toBe('code');
      expect(authorizationUrl.searchParams.get('state')).toBe('oauth-test-state');

      const transaction = await prisma.oAuthTransaction.findFirst({
        where: {
          provider: AuthProvider.MICROSOFT,
        },
      });

      expect(transaction).not.toBeNull();
    });
  });

  describe('OAuth callback', () => {
    it('should authenticate a new Google user with a verified email', async () => {
      const state = await beginOAuth('google');

      const response = await completeOAuth('google', state).expect(302);

      expect(response.headers.location).toBeDefined();
      expect(response.headers['set-cookie']).toBeDefined();

      const user = await prisma.user.findUnique({
        where: {
          email: 'student@example.com',
        },
        include: {
          authAccounts: true,
        },
      });

      expect(user).not.toBeNull();
      expect(user?.emailVerified).toBe(true);
      expect(user?.firstName).toBe('Edwin');
      expect(user?.lastName).toBe('Ashley');
      expect(user?.authAccounts).toHaveLength(1);
      expect(user?.authAccounts[0].provider).toBe(AuthProvider.GOOGLE);
      expect(user?.authAccounts[0].providerAccountId).toBe('google-user-123');

      expect(sendVerificationEmail).not.toHaveBeenCalled();
    });

    it('should require Nexlect email verification for a new Microsoft user', async () => {
      oidcMocks.claims.value = {
        sub: 'microsoft-user-456',
        email: 'microsoft.student@example.com',
        email_verified: true,
        given_name: 'Microsoft',
        family_name: 'Student',
        name: 'Microsoft Student',
      };

      const state = await beginOAuth('microsoft');

      const response = await completeOAuth('microsoft', state).expect(302);

      expect(response.headers.location).toContain('verification=pending');

      const user = await prisma.user.findUnique({
        where: {
          email: 'microsoft.student@example.com',
        },
        include: {
          authAccounts: true,
        },
      });

      expect(user).not.toBeNull();
      expect(user?.emailVerified).toBe(false);
      expect(user?.authAccounts).toHaveLength(1);
      expect(user?.authAccounts[0].provider).toBe(AuthProvider.MICROSOFT);

      expect(sendVerificationEmail).toHaveBeenCalledOnce();
    });

    it('should reject a callback with a missing state', async () => {
      await request(app)
        .get('/api/v1/auth/google/callback')
        .query({
          code: 'oauth-test-code',
        })
        .expect(400);
    });

    it('should reject an invalid OAuth state', async () => {
      await request(app)
        .get('/api/v1/auth/google/callback')
        .query({
          code: 'oauth-test-code',
          state: 'invalid-state',
        })
        .expect(400);
    });

    it('should reject an expired OAuth transaction', async () => {
      const state = await beginOAuth('google');

      await prisma.oAuthTransaction.updateMany({
        where: {
          provider: AuthProvider.GOOGLE,
        },
        data: {
          expiresAt: new Date(Date.now() - 60_000),
        },
      });

      await completeOAuth('google', state).expect(400);
    });

    it('should reject a reused OAuth transaction', async () => {
      const state = await beginOAuth('google');

      await completeOAuth('google', state).expect(302);

      await completeOAuth('google', state).expect(400);
    });

    it('should reject automatic linking to an existing Nexlect account', async () => {
      await prisma.user.create({
        data: {
          firstName: 'Existing',
          lastName: 'Student',
          email: 'student@example.com',
          emailVerified: true,
        },
      });

      const state = await beginOAuth('google');

      await completeOAuth('google', state).expect(409);

      const accounts = await prisma.authAccount.findMany();

      expect(accounts).toHaveLength(0);
    });

    it('should authenticate an existing provider account', async () => {
      const user = await prisma.user.create({
        data: {
          firstName: 'Existing',
          lastName: 'Student',
          email: 'existing.student@example.com',
          emailVerified: true,
          authAccounts: {
            create: {
              provider: AuthProvider.GOOGLE,
              providerAccountId: 'google-user-123',
            },
          },
        },
      });

      oidcMocks.claims.value = {
        sub: 'google-user-123',
        email: 'existing.student@example.com',
        email_verified: true,
      };

      const state = await beginOAuth('google');

      const response = await completeOAuth('google', state).expect(302);

      expect(response.headers.location).toBeDefined();
      expect(response.headers['set-cookie']).toBeDefined();

      const sessions = await prisma.authSession.findMany({
        where: {
          userId: user.id,
        },
      });

      expect(sessions).toHaveLength(1);
    });

    it('should reject an identity response without a subject claim', async () => {
      oidcMocks.claims.value = {
        email: 'student@example.com',
        email_verified: true,
      };

      const state = await beginOAuth('google');

      await completeOAuth('google', state).expect(401);
    });

    it('should reject a new identity without a usable email address', async () => {
      oidcMocks.claims.value = {
        sub: 'google-user-without-email',
      };

      const state = await beginOAuth('google');

      await completeOAuth('google', state).expect(400);
    });
  });
});
