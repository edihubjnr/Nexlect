import { defineConfig } from 'vitest/config';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

// Resolve the project root and the test environment file.
const currentDirectory = dirname(fileURLToPath(import.meta.url));
const testEnvironmentPath = resolve(currentDirectory, '../../.env.test');

// Load test environment variables before importing application modules.
const result = dotenv.config({
  path: testEnvironmentPath,
  override: true,
});

if (result.error) {
  throw new Error(
    'Unable to load .env.test. Create the file in the Nexlect project root before running tests.',
  );
}

// Protect the development database from accidental test operations.
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is missing from .env.test.');
}

const databaseName = new URL(databaseUrl).pathname.replace(/^\/+/, '');

if (databaseName !== 'nexlect_test_db') {
  throw new Error(`Unsafe test database: "${databaseName}". Expected "nexlect_test_db".`);
}

if (process.env.NODE_ENV !== 'test') {
  throw new Error('NODE_ENV must be set to "test" in .env.test.');
}

export default defineConfig({
test: {
  environment: 'node',
  include: ['tests/**/*.test.ts'],
  setupFiles: ['./tests/setup.ts'],
  testTimeout: 15000,
  hookTimeout: 15000,

  // Integration tests share one database, so run them sequentially.
  fileParallelism: false,
  maxWorkers: 1,

  clearMocks: true,
  restoreMocks: true,
},
});
