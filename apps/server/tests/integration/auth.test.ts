import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const { sendVerificationEmail } = vi.hoisted(() => ({
  sendVerificationEmail: vi.fn(
    async (_input: { email: string; firstName: string; verificationUrl: string }) => undefined,
  ),
}));

vi.mock('../../src/services/email.service.js', () => ({
  sendVerificationEmail,
}));

import app from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { hashToken } from '../../src/utils/token.util.js';

const trustedOrigin = 'http://localhost:5173';

const registrationData = {
  firstName: 'Edwin',
  lastName: 'Ashley',
  studentId: 'NEX2026001',
  email: 'edwin@example.com',
  department: 'Computer Science',
  password: 'SecurePass123',
};

function registerRequest(data = registrationData) {
  return request(app).post('/api/v1/auth/register').set('Origin', trustedOrigin).send(data);
}

function getVerificationToken(): string {
  const email = sendVerificationEmail.mock.calls[0]?.[0];

  if (!email) {
    throw new Error('Verification email was not sent.');
  }

  return new URL(email.verificationUrl).searchParams.get('token') ?? '';
}

describe('Authentication integration tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('POST /api/v1/auth/register', () => {
    it('should register a student and send a verification email', async () => {
      const response = await registerRequest();

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user.email).toBe(registrationData.email);
      expect(response.body.data.user.emailVerified).toBe(false);

      expect(sendVerificationEmail).toHaveBeenCalledOnce();

      const user = await prisma.user.findUnique({
        where: { email: registrationData.email },
      });

      expect(user).not.toBeNull();
      expect(user?.passwordHash).not.toBe(registrationData.password);
      expect(user?.emailVerified).toBe(false);

      const verificationToken = await prisma.emailVerificationToken.findFirst({
        where: { userId: user!.id },
      });

      expect(verificationToken).not.toBeNull();
      expect(verificationToken?.tokenHash).toBe(hashToken(getVerificationToken()));
    });

    it('should reject duplicate registrations', async () => {
      await registerRequest();

      const response = await registerRequest();

      expect(response.status).toBe(409);
      expect(response.body.success).toBe(false);
    });

    it('should reject invalid registration data', async () => {
      const response = await registerRequest({
        ...registrationData,
        password: 'weak',
      });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Request validation failed.');
    });

    it('should reject requests from untrusted origins', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .set('Origin', 'https://malicious.example')
        .send(registrationData);

      expect(response.status).toBe(403);

      const user = await prisma.user.findUnique({
        where: { email: registrationData.email },
      });

      expect(user).toBeNull();
    });
  });

  describe('POST /api/v1/auth/verify-email', () => {
    it('should verify an account using a valid token', async () => {
      await registerRequest();

      const token = getVerificationToken();

      const response = await request(app)
        .post('/api/v1/auth/verify-email')
        .set('Origin', trustedOrigin)
        .send({ token });

      expect(response.status).toBe(200);
      expect(response.body.data.verified).toBe(true);

      const user = await prisma.user.findUnique({
        where: { email: registrationData.email },
      });

      expect(user?.emailVerified).toBe(true);
    });

    it('should reject a verification token that has already been used', async () => {
      await registerRequest();

      const token = getVerificationToken();

      await request(app)
        .post('/api/v1/auth/verify-email')
        .set('Origin', trustedOrigin)
        .send({ token });

      const response = await request(app)
        .post('/api/v1/auth/verify-email')
        .set('Origin', trustedOrigin)
        .send({ token });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should reject an invalid verification token', async () => {
      const response = await request(app)
        .post('/api/v1/auth/verify-email')
        .set('Origin', trustedOrigin)
        .send({ token: 'invalid-verification-token' });

      expect(response.status).toBe(400);
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('should reject login when the email is not verified', async () => {
      await registerRequest();

      const response = await request(app)
        .post('/api/v1/auth/login')
        .set('Origin', trustedOrigin)
        .send({
          email: registrationData.email,
          password: registrationData.password,
        });

      expect(response.status).toBe(403);
      expect(response.body.message).toContain('verify your email');
    });

    it('should authenticate a verified user and set authentication cookies', async () => {
      await registerRequest();

      const token = getVerificationToken();

      await request(app)
        .post('/api/v1/auth/verify-email')
        .set('Origin', trustedOrigin)
        .send({ token });

      const response = await request(app)
        .post('/api/v1/auth/login')
        .set('Origin', trustedOrigin)
        .send({
          email: registrationData.email,
          password: registrationData.password,
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user.email).toBe(registrationData.email);

      const cookies = String(response.headers['set-cookie'] ?? '');

      expect(cookies).toContain('nexlect_access=');
      expect(cookies).toContain('nexlect_refresh=');

      const sessions = await prisma.authSession.findMany({
        where: {
          user: { email: registrationData.email },
          revokedAt: null,
        },
      });

      expect(sessions).toHaveLength(1);
    });

    it('should reject incorrect passwords', async () => {
      await registerRequest();

      const token = getVerificationToken();

      await request(app)
        .post('/api/v1/auth/verify-email')
        .set('Origin', trustedOrigin)
        .send({ token });

      const response = await request(app)
        .post('/api/v1/auth/login')
        .set('Origin', trustedOrigin)
        .send({
          email: registrationData.email,
          password: 'IncorrectPassword123',
        });

      expect(response.status).toBe(401);
    });
  });

  describe('POST /api/v1/auth/refresh', () => {
    it('should rotate a valid refresh token', async () => {
      const { refreshCookie } = await createAuthenticatedSession();

      const refreshResponse = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Origin', trustedOrigin)
        .set('Cookie', refreshCookie);

      expect(refreshResponse.status).toBe(200);

      const newRefreshCookie = getCookie(refreshResponse, 'nexlect_refresh');

      expect(newRefreshCookie).not.toBe(refreshCookie);

      const sessions = await prisma.authSession.findMany();

      expect(sessions).toHaveLength(2);

      const revokedSession = sessions.find((session) => session.revokedAt !== null);
      const activeSession = sessions.find((session) => session.revokedAt === null);

      expect(revokedSession).toBeDefined();
      expect(activeSession).toBeDefined();
      expect(revokedSession?.familyId).toBe(activeSession?.familyId);
    });

    it('should reject a refresh token that has already been rotated', async () => {
      const { refreshCookie } = await createAuthenticatedSession();

      // First request rotates the original refresh token.
      const refreshResponse = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Origin', trustedOrigin)
        .set('Cookie', refreshCookie);

      expect(refreshResponse.status).toBe(200);

      // Reusing the original token should be rejected.
      const replayResponse = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Origin', trustedOrigin)
        .set('Cookie', refreshCookie);

      expect(replayResponse.status).toBe(401);

      const sessions = await prisma.authSession.findMany();

      // Reuse detection should revoke every session in the token family.
      expect(sessions.length).toBeGreaterThan(0);
      expect(sessions.every((session) => session.revokedAt !== null)).toBe(true);
    });

    it('should reject requests without a refresh token', async () => {
      const response = await request(app).post('/api/v1/auth/refresh').set('Origin', trustedOrigin);

      expect(response.status).toBe(401);
    });
    it('should reject concurrent reuse of the same refresh token and revoke its family', async () => {
      const { refreshCookie } = await createAuthenticatedSession();

      const rawRefreshToken = refreshCookie.slice('nexlect_refresh='.length);

      const originalSession = await prisma.authSession.findUnique({
        where: {
          refreshTokenHash: hashToken(rawRefreshToken),
        },
      });

      expect(originalSession).not.toBeNull();

      const familyId = originalSession!.familyId;

      // Both requests attempt to rotate the same token concurrently.
      const [firstResponse, secondResponse] = await Promise.all([
        request(app)
          .post('/api/v1/auth/refresh')
          .set('Origin', trustedOrigin)
          .set('Cookie', refreshCookie),

        request(app)
          .post('/api/v1/auth/refresh')
          .set('Origin', trustedOrigin)
          .set('Cookie', refreshCookie),
      ]);

      const statuses = [firstResponse.status, secondResponse.status].sort((a, b) => a - b);

      // One request succeeds; the other detects token reuse.
      expect(statuses).toEqual([200, 401]);

      const familySessions = await prisma.authSession.findMany({
        where: { familyId },
      });

      expect(familySessions.length).toBeGreaterThanOrEqual(2);

      // Reuse detection must revoke every session in this family.
      expect(familySessions.every((session) => session.revokedAt !== null)).toBe(true);
    });

    it('should reject an expired refresh token without creating a new session', async () => {
      const { refreshCookie } = await createAuthenticatedSession();

      const rawRefreshToken = refreshCookie.slice('nexlect_refresh='.length);

      // Artificially expire the session.
      await prisma.authSession.update({
        where: {
          refreshTokenHash: hashToken(rawRefreshToken),
        },
        data: {
          expiresAt: new Date(Date.now() - 60_000),
        },
      });

      const response = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Origin', trustedOrigin)
        .set('Cookie', refreshCookie);

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);

      // No replacement session should have been created.
      const sessions = await prisma.authSession.findMany();

      expect(sessions).toHaveLength(1);
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('should revoke the current session when a user logs out', async () => {
      const { refreshCookie } = await createAuthenticatedSession();

      const logoutResponse = await request(app)
        .post('/api/v1/auth/logout')
        .set('Origin', trustedOrigin)
        .set('Cookie', refreshCookie);

      expect(logoutResponse.status).toBe(200);

      const sessions = await prisma.authSession.findMany();

      expect(sessions).toHaveLength(1);
      expect(sessions[0]?.revokedAt).not.toBeNull();
    });
  });
});

type CookieResponse = {
  headers: {
    'set-cookie'?: string | string[];
  };
};

function getCookie(response: CookieResponse, name: string): string {
  const rawCookies = response.headers['set-cookie'];

  const headers = Array.isArray(rawCookies)
    ? rawCookies
    : rawCookies
      ? rawCookies.split(/,(?=\s*[^;,]+=)/)
      : [];

  const cookie = headers
    .map((header) => header.split(';', 1)[0])
    .find((value) => value?.startsWith(`${name}=`));

  if (!cookie) {
    throw new Error(`Cookie "${name}" was not found.`);
  }

  return cookie;
}

async function createAuthenticatedSession() {
  await registerRequest();

  const verificationToken = getVerificationToken();

  const verificationResponse = await request(app)
    .post('/api/v1/auth/verify-email')
    .set('Origin', trustedOrigin)
    .send({ token: verificationToken });

  expect(verificationResponse.status).toBe(200);

  const loginResponse = await request(app)
    .post('/api/v1/auth/login')
    .set('Origin', trustedOrigin)
    .send({
      email: registrationData.email,
      password: registrationData.password,
    });

  expect(loginResponse.status).toBe(200);

  return {
    loginResponse,
    refreshCookie: getCookie(loginResponse, 'nexlect_refresh'),
  };
}


