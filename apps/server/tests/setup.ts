import { afterAll, beforeEach } from 'vitest';
import { resetAuthRateLimitsForTests } from '../src/middlewares/rate-limit.middleware.js';
import { prisma } from '../src/config/database.js';

function assertTestDatabase(): void {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('Test DATABASE_URL is missing.');
  }

  const databaseName = new URL(databaseUrl).pathname.replace(/^\/+/, '');

  if (databaseName !== 'nexlect_test_db') {
    throw new Error(`Unsafe test database: ${databaseName}. Expected nexlect_test_db.`);
  }
}

assertTestDatabase();

/**
 * Removes test records before every test.
 *
 * Delete dependent records before their parent users
 * to respect PostgreSQL foreign-key constraints.
 */
beforeEach(async () => {
  assertTestDatabase();

  resetAuthRateLimitsForTests();

  await prisma.$transaction([
    prisma.oAuthTransaction.deleteMany(),
    prisma.authSession.deleteMany(),
    prisma.emailVerificationToken.deleteMany(),
    prisma.authAccount.deleteMany(),
    prisma.user.deleteMany(),
  ]);
});

/**
 * Disconnects Prisma after the test suite finishes.
 */
afterAll(async () => {
  await prisma.$disconnect();
});
