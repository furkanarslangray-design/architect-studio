/**
 * A throwaway PostgreSQL for the tenant integration test.
 *
 * The binaries come from the `embedded-postgres` npm package, so the test needs
 * no Docker daemon, no system Postgres and no root: `initdb` and `postgres` run
 * as the current user against a temp directory, on a free port, and the cluster
 * is deleted afterwards. `TEST_DATABASE_URL` still wins when a real database is
 * available, so CI can point at a service container instead.
 */

import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

export interface TempPostgres {
  url: string;
  stop(): Promise<void>;
}

interface EmbeddedPostgresInstance {
  initialise(): Promise<void>;
  start(): Promise<void>;
  stop(): Promise<void>;
  createDatabase(name: string): Promise<void>;
}

type EmbeddedPostgresCtor = new (options: {
  databaseDir: string;
  port: number;
  user: string;
  password: string;
  persistent: boolean;
  onLog?: (message: string) => void;
  onError?: (message: unknown) => void;
}) => EmbeddedPostgresInstance;

const MIGRATIONS_DIR = join(__dirname, "..", "..", "drizzle");
const DATABASE = "architect";
const USER = "postgres";
const PASSWORD = "postgres";
const WAIT_TIMEOUT_MS = 30_000;

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const port = typeof address === "object" && address ? address.port : 0;
      probe.close(() => (port ? resolve(port) : reject(new Error("Could not reserve a port"))));
    });
  });
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(url: string): Promise<void> {
  const postgres = (await import("postgres")).default;
  const deadline = Date.now() + WAIT_TIMEOUT_MS;
  let lastError: unknown;
  while (Date.now() < deadline) {
    const client = postgres(url, { max: 1, connect_timeout: 2 });
    try {
      await client`select 1`;
      await client.end({ timeout: 1 });
      return;
    } catch (error) {
      lastError = error;
      await client.end({ timeout: 1 }).catch(() => undefined);
      await sleep(250);
    }
  }
  throw new Error(
    `Embedded Postgres did not accept connections within ${WAIT_TIMEOUT_MS} ms: ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`,
  );
}

/** Applies the committed `drizzle/` set exactly as `pnpm db:migrate` would. */
async function applyMigrations(url: string): Promise<void> {
  const postgres = (await import("postgres")).default;
  const files = (await readdir(MIGRATIONS_DIR)).filter((name) => name.endsWith(".sql")).sort();
  if (files.length === 0) throw new Error(`No migration files found in ${MIGRATIONS_DIR}. Run pnpm db:generate.`);

  const client = postgres(url, { max: 1 });
  try {
    await client`CREATE TABLE IF NOT EXISTS _test_migrations (name text primary key)`;
    for (const file of files) {
      const applied = await client`SELECT 1 FROM _test_migrations WHERE name = ${file}`;
      if (applied.length > 0) continue;
      const sqlText = await readFile(join(MIGRATIONS_DIR, file), "utf8");
      for (const statement of sqlText.split("--> statement-breakpoint")) {
        const trimmed = statement.trim();
        if (trimmed) await client.unsafe(trimmed);
      }
      await client`INSERT INTO _test_migrations (name) VALUES (${file})`;
    }
  } finally {
    await client.end({ timeout: 5 });
  }
}

let shared: Promise<TempPostgres> | undefined;

/**
 * Starts the cluster once per test process: `initdb` takes a few seconds and the
 * suite has no reason to pay for it twice.
 */
export function startTempPostgres(): Promise<TempPostgres> {
  shared ??= (async () => {
    const { default: EmbeddedPostgres } = require("embedded-postgres") as {
      default: EmbeddedPostgresCtor;
    };
    const databaseDir = await mkdtemp(join(tmpdir(), "architect-pg-"));
    const port = await freePort();
    const instance = new EmbeddedPostgres({
      databaseDir,
      port,
      user: USER,
      password: PASSWORD,
      persistent: false,
      onLog: () => undefined,
      onError: () => undefined,
    });

    const base = `postgres://${USER}:${PASSWORD}@127.0.0.1:${port}`;
    try {
      await instance.initialise();
      await instance.start();
      await waitForServer(`${base}/postgres`);
      await instance.createDatabase(DATABASE);
      const url = `${base}/${DATABASE}`;
      await applyMigrations(url);
      return {
        url,
        async stop() {
          await instance.stop().catch(() => undefined);
          await rm(databaseDir, { recursive: true, force: true });
        },
      };
    } catch (error) {
      await instance.stop().catch(() => undefined);
      await rm(databaseDir, { recursive: true, force: true });
      throw error;
    }
  })();
  return shared;
}
