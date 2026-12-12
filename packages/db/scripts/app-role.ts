/**
 * Creates or updates the application role from `app-role.sql`.
 *
 * Runs as the owner (the same connection string as `db:migrate`), so local
 * development and CI apply the one committed file instead of a copy-pasted
 * `psql` line. A production owner runs the same file and changes the password.
 */

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import postgres from "postgres";

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    console.error("db:app-role needs DATABASE_URL, the owner connection used for migrations.");
    process.exitCode = 1;
    return;
  }

  const sqlFile = resolve(__dirname, "app-role.sql");
  const statements = await readFile(sqlFile, "utf8");
  const client = postgres(connectionString, { max: 1 });
  try {
    await client.unsafe(statements);
    console.log("Application role ready: architect_app (NOSUPERUSER, NOBYPASSRLS).");
  } finally {
    await client.end({ timeout: 5 });
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
