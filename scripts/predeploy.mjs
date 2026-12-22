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
 * The role keeps the defaults `CREATE ROLE` gives it (no superuser, no
 * BYPASSRLS, no CREATEDB/CREATEROLE, no REPLICATION). It is not altered into
 * them: on a managed Postgres the owner connection is not a superuser and
 * cannot change those attributes, so `ALTER ROLE ... NOSUPERUSER` fails and
 * would take the whole deploy down.
 *
 * Plain JavaScript on purpose: the runtime image has the production dependency
 * tree and the bundle, not TypeScript or the dev toolchain.
 */

import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

const APP_ROLE = "architect_app";

/** Grants the app role needs after every migration run. Schema is qualified. */
export const GRANT_STATEMENTS = [
  `GRANT USAGE ON SCHEMA public TO ${APP_ROLE}`,
  `REVOKE CREATE ON SCHEMA public FROM ${APP_ROLE}`,
  `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${APP_ROLE}`,
  `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${APP_ROLE}`,
  `GRANT EXECUTE ON FUNCTION public.project_tenant(uuid) TO ${APP_ROLE}`,
];

const literal = (value) => `'${value.replaceAll("'", "''")}'`;

/**
 * Creates the role when it is missing, otherwise only refreshes its password,
 * then applies the grants. Never changes role attributes: that needs a
 * superuser the managed database owner is not.
 *
 * @param {{ (strings: TemplateStringsArray, ...values: unknown[]): Promise<unknown[]>, unsafe: (sql: string) => Promise<unknown> }} client
 * @param {string} appPassword
 * @param {(message: string) => void} [log]
 */
export async function applyRoleAndGrants(client, appPassword, log = console.log) {
  const existing = await client`SELECT 1 FROM pg_roles WHERE rolname = ${APP_ROLE}`;
  if (existing.length === 0) {
    await client.unsafe(`CREATE ROLE ${APP_ROLE} LOGIN PASSWORD ${literal(appPassword)}`);
    log(`predeploy: created role ${APP_ROLE}`);
  } else {
    await client.unsafe(`ALTER ROLE ${APP_ROLE} PASSWORD ${literal(appPassword)}`);
  }

  for (const statement of GRANT_STATEMENTS) {
    await client.unsafe(statement);
  }
  log(`predeploy: ${APP_ROLE} grants applied`);
}

/** Reads and validates the two connection URLs. Exits the process on misuse. */
function readConfig() {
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
  if (appRole !== APP_ROLE) {
    console.error(`predeploy: APP_DATABASE_URL must connect as ${APP_ROLE}, got "${appRole}"`);
    process.exit(1);
  }
  if (appPassword.length < 8) {
    console.error(`predeploy: the ${APP_ROLE} password in APP_DATABASE_URL is shorter than 8 characters`);
    process.exit(1);
  }

  return { ownerUrl, appPassword };
}

// The image copies the set to /app/migrations; a checkout runs the same file
// with the source path. No other location is guessed.
function migrationsFolder() {
  const imageFolder = new URL("./migrations/", import.meta.url).pathname;
  const sourceFolder = new URL("../packages/db/drizzle/", import.meta.url).pathname;
  return process.env.MIGRATIONS_DIR?.trim() || (existsSync(imageFolder) ? imageFolder : sourceFolder);
}

async function main() {
  const { ownerUrl, appPassword } = readConfig();
  const client = postgres(ownerUrl, { max: 1, connect_timeout: 15 });
  try {
    await migrate(drizzle(client), { migrationsFolder: migrationsFolder() });
    console.log("predeploy: migration set applied");

    await applyRoleAndGrants(client, appPassword);
  } catch (error) {
    console.error("predeploy failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await client.end({ timeout: 5 }).catch(() => undefined);
  }
}

// Importing this module (tests) must not run the deploy step.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
