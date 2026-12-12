/**
 * Boot-time deployment step for the container image.
 *
 * Runs before the server, as the database owner (`DATABASE_URL`):
 *
 * 1. applies the committed Drizzle migration set (the same hashes `pnpm
 *    db:migrate` records, so the two never disagree), then
 * 2. creates or updates `architect_app` with the password from
 *    `APP_DATABASE_URL` and grants it the row-level permissions it needs.
 *
 * The app itself connects with `APP_DATABASE_URL`, so a request never runs as
 * the owner and never bypasses a policy. With no `DATABASE_URL` (local image
 * smoke test) this is a no-op and the server starts as before.
 *
 * Plain JavaScript on purpose: the runtime image has the production dependency
 * tree and the bundle, not TypeScript or the dev toolchain.
 */

import { existsSync } from "node:fs";

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

const ownerUrl = process.env.DATABASE_URL?.trim();
if (!ownerUrl) {
  console.log("predeploy: DATABASE_URL is not set, skipping migrations");
  process.exit(0);
}

const appUrl = process.env.APP_DATABASE_URL?.trim();
if (!appUrl) {
  console.error("predeploy: APP_DATABASE_URL is required when DATABASE_URL is set");
  process.exit(1);
}

const parsedApp = new URL(appUrl);
const appRole = decodeURIComponent(parsedApp.username || "");
const appPassword = decodeURIComponent(parsedApp.password || "");
if (appRole !== "architect_app") {
  console.error(`predeploy: APP_DATABASE_URL must connect as architect_app, got "${appRole}"`);
  process.exit(1);
}
if (appPassword.length < 8) {
  console.error("predeploy: the architect_app password in APP_DATABASE_URL is shorter than 8 characters");
  process.exit(1);
}

// The image copies the set to /app/migrations; a checkout runs the same file
// with the source path. No other location is guessed.
const imageFolder = new URL("./migrations/", import.meta.url).pathname;
const sourceFolder = new URL("../packages/db/drizzle/", import.meta.url).pathname;
const migrationsFolder =
  process.env.MIGRATIONS_DIR?.trim() || (existsSync(imageFolder) ? imageFolder : sourceFolder);
const literal = (value) => `'${value.replaceAll("'", "''")}'`;

const client = postgres(ownerUrl, { max: 1, connect_timeout: 15 });
try {
  await migrate(drizzle(client), { migrationsFolder });
  console.log("predeploy: migration set applied");

  const existing = await client`SELECT 1 FROM pg_roles WHERE rolname = 'architect_app'`;
  if (existing.length === 0) {
    await client.unsafe(`CREATE ROLE architect_app LOGIN PASSWORD ${literal(appPassword)}`);
    console.log("predeploy: created role architect_app");
  } else {
    await client.unsafe(`ALTER ROLE architect_app PASSWORD ${literal(appPassword)}`);
  }
  await client.unsafe(
    "ALTER ROLE architect_app NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION",
  );

  await client.unsafe("GRANT USAGE ON SCHEMA public TO architect_app");
  await client.unsafe("REVOKE CREATE ON SCHEMA public FROM architect_app");
  await client.unsafe("GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO architect_app");
  await client.unsafe("GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO architect_app");
  await client.unsafe("GRANT EXECUTE ON FUNCTION public.project_tenant(uuid) TO architect_app");
  console.log("predeploy: architect_app grants applied");
} catch (error) {
  console.error("predeploy failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.end({ timeout: 5 }).catch(() => undefined);
}
