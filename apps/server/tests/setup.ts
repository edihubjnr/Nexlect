import { beforeAll } from 'vitest';

beforeAll(() => {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('Test DATABASE_URL is missing.');
  }

  const databaseName = new URL(databaseUrl).pathname.replace(/^\/+/, '');

  if (databaseName !== 'nexlect_test_db') {
    throw new Error(`Tests must use nexlect_test_db. Received: ${databaseName}`);
  }
});
