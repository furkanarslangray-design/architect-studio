/**
 * Applies the committed migration set in `packages/db/drizzle/`.
 *
 * Deliberately a command, never a request handler: `pnpm db:migrate` runs it
 * with one connection, and a boot-time run is opt-in via `ARCHITECT_MIGRATE=1`.
 */

import { resolve } from "node:path";

import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    console.error("db:migrate needs DATABASE_URL, for example postgres://user:pass@host:5432/architect");
    process.exitCode = 1;
    return;
  }

  const client = postgres(connectionString, { max: 1 });
  try {
    await migrate(drizzle(client), { migrationsFolder: resolve(__dirname, "..", "drizzle") });
    console.log("Migration set applied.");
  } finally {
    await client.end({ timeout: 5 });
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
