/**
 * Transaction-scoped tenant context for Postgres row level security.
 *
 * The policies in `drizzle/0006_tenant_isolation.sql` read three session
 * settings: `app.tenant_id`, `app.api_key_hash` and `app.session_token`. A
 * setting set with `set_config(..., true)` lives only inside its transaction, so
 * a pooled connection cannot carry one request's tenant into the next.
 *
 * Every helper here opens one transaction, sets the value, and runs the caller's
 * queries on that transaction. The base `db` handle stays available for tables
 * the policies do not protect (`users`, `oauth_clients`, `oauth_tokens`).
 *
 * `withPublic` runs a transaction with no setting at all. It is only for a table
 * whose policy deliberately exposes global rows, such as the webhook ledger.
 */

import { sql } from "drizzle-orm";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";

import * as schema from "./schema";

export type TenantTransaction = PostgresJsDatabase<typeof schema>;

const TENANT_SETTING = "app.tenant_id";
const API_KEY_HASH_SETTING = "app.api_key_hash";
const SESSION_TOKEN_SETTING = "app.session_token";
const SESSION_ID_SETTING = "app.session_id";

const DEFAULT_POOL_SIZE = 10;

export interface TenantDatabaseOptions {
  /** `postgres://user:pass@host:5432/db`; the app role, normally `APP_DATABASE_URL`. */
  connectionString: string;
  max?: number;
  connectTimeoutSeconds?: number;
}

export interface TenantDatabase {
  /** The unscoped handle; only tables without a policy may be read through it. */
  db: PostgresJsDatabase<typeof schema>;
  /** Scopes every query in `fn` to one tenant through the transaction setting. */
  withTenant<T>(tenantId: string, fn: (tx: TenantTransaction) => Promise<T>): Promise<T>;
  /** The pre-tenant key lookup: a row is visible only for this token hash. */
  withApiKeyHash<T>(tokenHash: string, fn: (tx: TenantTransaction) => Promise<T>): Promise<T>;
  /** The pre-tenant session lookup, keyed on the cookie token hash. */
  withSessionToken<T>(tokenHash: string, fn: (tx: TenantTransaction) => Promise<T>): Promise<T>;
  /** Sign-out: one session id, which is a 128-bit random value the caller holds. */
  withSessionId<T>(sessionId: string, fn: (tx: TenantTransaction) => Promise<T>): Promise<T>;
  /**
   * Deletes expired sessions only; the policy allows exactly that row set, so
   * this is not a general cross-tenant handle.
   */
  withExpiredSessions<T>(fn: (tx: TenantTransaction) => Promise<T>): Promise<T>;
  /** A transaction with no setting: global rows only. */
  withPublic<T>(fn: (tx: TenantTransaction) => Promise<T>): Promise<T>;
  /**
   * Tenant when one is known, no setting otherwise. Only for a table whose
   * policy deliberately allows global rows, such as the webhook ledger.
   */
  withScope<T>(tenantId: string | undefined, fn: (tx: TenantTransaction) => Promise<T>): Promise<T>;
  ready(): Promise<void>;
  close(): Promise<void>;
}

function requireId(value: string, name: string): string {
  const id = value?.trim();
  if (!id) throw new Error(`${name} must not be empty.`);
  return id;
}

export function createTenantDatabase(options: TenantDatabaseOptions): TenantDatabase {
  const connectionString = options.connectionString?.trim();
  if (!connectionString) {
    throw new Error("createTenantDatabase needs a connection string; set APP_DATABASE_URL.");
  }

  // Loaded lazily so an sqlite-only process never opens a socket.
  const postgresModule = require("postgres") as typeof import("postgres");
  const client = postgresModule.default(connectionString, {
    max: options.max ?? DEFAULT_POOL_SIZE,
    connect_timeout: options.connectTimeoutSeconds ?? 10,
    idle_timeout: 30,
  });
  const db = drizzle(client, { schema });

  async function run<T>(
    settings: ReadonlyArray<readonly [string, string]>,
    fn: (tx: TenantTransaction) => Promise<T>,
  ): Promise<T> {
    return db.transaction(async (tx) => {
      for (const [key, value] of settings) {
        await tx.execute(sql`select set_config(${key}, ${value}, true)`);
      }
      // Drizzle types the transaction as `PgTransaction`; its query API is the
      // same one callers use on `db`, and the cast keeps call sites unchanged.
      return fn(tx as unknown as TenantTransaction);
    });
  }

  return {
    db,
    withTenant: (tenantId, fn) => run([[TENANT_SETTING, requireId(tenantId, "tenantId")]], fn),
    withApiKeyHash: (tokenHash, fn) =>
      run([[API_KEY_HASH_SETTING, requireId(tokenHash, "tokenHash")]], fn),
    withSessionToken: (tokenHash, fn) =>
      run([[SESSION_TOKEN_SETTING, requireId(tokenHash, "tokenHash")]], fn),
    withSessionId: (sessionId, fn) => run([[SESSION_ID_SETTING, requireId(sessionId, "sessionId")]], fn),
    withExpiredSessions: (fn) => run([], fn),
    withPublic: (fn) => run([], fn),
    withScope: (tenantId, fn) =>
      run(tenantId ? [[TENANT_SETTING, requireId(tenantId, "tenantId")]] : [], fn),
    async ready() {
      try {
        await client`select 1`;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`Cannot reach the Postgres database (${reason}). Check APP_DATABASE_URL.`);
      }
    },
    async close() {
      await client.end({ timeout: 5 });
    },
  };
}
