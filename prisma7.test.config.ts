import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { defineConfig, env } from "prisma/config";

const testEnvPath = fileURLToPath(new URL("./.env.test", import.meta.url));

const result = dotenv.config({
  path: testEnvPath,
  override: true,
});

if (result.error) {
  throw new Error("Unable to load .env.test.");
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("Test DATABASE_URL is missing.");
}

const databaseName = new URL(databaseUrl).pathname.replace(/^\/+/, "");

if (databaseName !== "nexlect_test_db") {
  throw new Error(
    `Unsafe Prisma test database: ${databaseName}. Expected nexlect_test_db.`,
  );
}

export default defineConfig({
  schema: "apps/server/prisma/schema.prisma",
  migrations: {
    path: "apps/server/prisma/migrations",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
