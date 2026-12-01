/**
 * Durable storage for authentication: OAuth clients, issued tokens and
 * personal API keys.
 *
 * Identity has to outlive the process: a token issued before a deploy must
 * verify after it, and the same GitHub account must resolve to the same tenant
 * every time it signs in. Only hashes are written for tokens and keys, so a
 * database dump never yields a usable credential.
 *
 * The sqlite project store keeps its own tables; this is the hosted schema from
 * `schema.ts`. `users.id` is the tenant key every other table references, so a
 * subject must be a UUID here — the in-memory implementation used by the local
 * CLI and the tests is deliberately more lenient.
 */

import { and, count, desc, eq, isNull, lte } from "drizzle-orm";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";

import * as schema from "./schema";

type Database = PostgresJsDatabase<typeof schema>;

export interface AuthClientRecord {
  clientId: string;
  clientName: string;
  redirectUris: string[];
  createdAt: string;
  ip: string | null;
}

/** One row per issued token; the hash is the key, the plaintext is never stored. */
export interface AuthTokenRecord {
  tokenHash: string;
  clientId: string;
  userId: string;
  scopes: string[];
  expiresAt: string;
  revokedAt: string | null;
}

export interface AuthApiKeyRecord {
  id: string;
  userId: string;
  name: string;
  prefix: string;
  tokenHash: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

/**
 * The port both implementations satisfy. Everything is async because the
 * Postgres one is; the OAuth server and the api key registry are only ever
 * called from async route handlers, so a single code path serves both.
 */
export interface AuthStore {
  /** Creates the `users` row for a UUID subject if it is missing. */
  ensureUser(userId: string): Promise<void>;
  /** Maps a GitHub account to a stable user id, creating it on first sign-in. */
  resolveGithubUser(input: { githubId: string; githubLogin?: string }): Promise<string>;

  saveOAuthClient(client: AuthClientRecord): Promise<void>;
  getOAuthClient(clientId: string): Promise<AuthClientRecord | undefined>;

  saveOAuthToken(token: AuthTokenRecord): Promise<void>;
  getOAuthToken(tokenHash: string): Promise<AuthTokenRecord | undefined>;
  /** Revokes one token; false when the hash is unknown. */
  revokeOAuthToken(tokenHash: string, at: string): Promise<boolean>;
  /** Drops rows whose window has passed; returns how many were removed. */
  pruneOAuthTokens(now: string): Promise<number>;

  saveApiKey(key: AuthApiKeyRecord): Promise<void>;
  listApiKeys(userId: string): Promise<AuthApiKeyRecord[]>;
  countActiveApiKeys(userId: string): Promise<number>;
  getApiKeyByHash(tokenHash: string): Promise<AuthApiKeyRecord | undefined>;
  getApiKey(userId: string, keyId: string): Promise<AuthApiKeyRecord | undefined>;
  revokeApiKey(userId: string, keyId: string, at: string): Promise<boolean>;
  touchApiKey(keyId: string, at: string): Promise<void>;

  /** Fails fast with the driver's message when the database is unreachable. */
  ready(): Promise<void>;
  close(): Promise<void>;
}

export interface PostgresAuthStoreOptions {
  /** `postgres://user:pass@host:5432/db`; normally `DATABASE_URL`. */
  connectionString: string;
  /** Pool size; auth traffic is small, so the default is deliberately lower. */
  max?: number;
  /** Seconds to wait for a connection before failing (default 10). */
  connectTimeoutSeconds?: number;
}

const DEFAULT_POOL_SIZE = 5;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toIso(value: unknown): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

function optionalIso(value: unknown): string | null {
  return value === null || value === undefined ? null : toIso(value);
}

function asUuid(userId: string): string {
  const id = userId?.trim() ?? "";
  if (!UUID_PATTERN.test(id)) {
    throw new Error(`AuthStore needs a UUID user id, got "${id}". Local mode keeps its keys in memory.`);
  }
  return id;
}

function toClient(row: {
  clientId: string;
  clientName: string;
  redirectUris: string[];
  ip: string | null;
  createdAt: Date | string;
}): AuthClientRecord {
  return {
    clientId: row.clientId,
    clientName: row.clientName,
    redirectUris: row.redirectUris,
    ip: row.ip,
    createdAt: toIso(row.createdAt),
  };
}

function toToken(row: {
  tokenHash: string;
  clientId: string;
  userId: string;
  scopes: string[];
  expiresAt: Date | string;
  revokedAt: Date | string | null;
}): AuthTokenRecord {
  return {
    tokenHash: row.tokenHash,
    clientId: row.clientId,
    userId: row.userId,
    scopes: row.scopes,
    expiresAt: toIso(row.expiresAt),
    revokedAt: optionalIso(row.revokedAt),
  };
}

function toApiKey(row: {
  id: string;
  userId: string;
  name: string;
  prefix: string;
  tokenHash: string;
  createdAt: Date | string;
  lastUsedAt: Date | string | null;
  revokedAt: Date | string | null;
}): AuthApiKeyRecord {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    prefix: row.prefix,
    tokenHash: row.tokenHash,
    createdAt: toIso(row.createdAt),
    lastUsedAt: optionalIso(row.lastUsedAt),
    revokedAt: optionalIso(row.revokedAt),
  };
}

export function createPostgresAuthStore(options: PostgresAuthStoreOptions): AuthStore {
  const connectionString = options.connectionString?.trim();
  if (!connectionString) {
    throw new Error("createPostgresAuthStore needs a connection string; set DATABASE_URL.");
  }

  // Loaded lazily for the same reason as the project store: a process without
  // DATABASE_URL must never open a socket or pay for the ESM driver.
  const postgresModule = require("postgres") as typeof import("postgres");
  const client = postgresModule.default(connectionString, {
    max: options.max ?? DEFAULT_POOL_SIZE,
    connect_timeout: options.connectTimeoutSeconds ?? 10,
    idle_timeout: 30,
  });
  const db: Database = drizzle(client, { schema });

  async function findUserByGithubId(githubId: string): Promise<string | undefined> {
    const rows = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.githubId, githubId))
      .limit(1);
    return rows[0]?.id;
  }

  return {
    async ensureUser(userId) {
      const id = asUuid(userId);
      await db.insert(schema.users).values({ id }).onConflictDoNothing({ target: schema.users.id });
    },

    async resolveGithubUser(input) {
      const githubId = input.githubId?.trim();
      if (!githubId) throw new Error("resolveGithubUser needs a GitHub id.");
      const existing = await findUserByGithubId(githubId);
      if (existing) return existing;

      const inserted = await db
        .insert(schema.users)
        .values({ githubId, githubLogin: input.githubLogin?.trim() || null })
        .onConflictDoNothing({ target: schema.users.githubId })
        .returning({ id: schema.users.id });
      if (inserted[0]) return inserted[0].id;

      // Another request created the row between the select and the insert.
      const raced = await findUserByGithubId(githubId);
      if (!raced) throw new Error(`Could not create or find the user for GitHub id ${githubId}.`);
      return raced;
    },

    async saveOAuthClient(record) {
      await db.insert(schema.oauthClients).values({
        clientId: record.clientId,
        clientName: record.clientName,
        redirectUris: record.redirectUris,
        ip: record.ip,
        createdAt: new Date(record.createdAt),
      });
    },

    async getOAuthClient(clientId) {
      if (!clientId) return undefined;
      const rows = await db
        .select({
          clientId: schema.oauthClients.clientId,
          clientName: schema.oauthClients.clientName,
          redirectUris: schema.oauthClients.redirectUris,
          ip: schema.oauthClients.ip,
          createdAt: schema.oauthClients.createdAt,
        })
        .from(schema.oauthClients)
        .where(eq(schema.oauthClients.clientId, clientId))
        .limit(1);
      return rows[0] ? toClient(rows[0]) : undefined;
    },

    async saveOAuthToken(token) {
      await db.insert(schema.oauthTokens).values({
        tokenHash: token.tokenHash,
        clientId: token.clientId,
        userId: asUuid(token.userId),
        scopes: token.scopes,
        expiresAt: new Date(token.expiresAt),
        revokedAt: token.revokedAt ? new Date(token.revokedAt) : null,
      });
    },

    async getOAuthToken(tokenHash) {
      if (!tokenHash) return undefined;
      const rows = await db
        .select({
          tokenHash: schema.oauthTokens.tokenHash,
          clientId: schema.oauthTokens.clientId,
          userId: schema.oauthTokens.userId,
          scopes: schema.oauthTokens.scopes,
          expiresAt: schema.oauthTokens.expiresAt,
          revokedAt: schema.oauthTokens.revokedAt,
        })
        .from(schema.oauthTokens)
        .where(eq(schema.oauthTokens.tokenHash, tokenHash))
        .limit(1);
      return rows[0] ? toToken(rows[0]) : undefined;
    },

    async revokeOAuthToken(tokenHash, at) {
      if (!tokenHash) return false;
      const rows = await db
        .update(schema.oauthTokens)
        .set({ revokedAt: new Date(at) })
        .where(and(eq(schema.oauthTokens.tokenHash, tokenHash), isNull(schema.oauthTokens.revokedAt)))
        .returning({ tokenHash: schema.oauthTokens.tokenHash });
      return rows.length > 0;
    },

    async pruneOAuthTokens(now) {
      const rows = await db
        .delete(schema.oauthTokens)
        .where(lte(schema.oauthTokens.expiresAt, new Date(now)))
        .returning({ tokenHash: schema.oauthTokens.tokenHash });
      return rows.length;
    },

    async saveApiKey(key) {
      const userId = asUuid(key.userId);
      await db.insert(schema.users).values({ id: userId }).onConflictDoNothing({ target: schema.users.id });
      await db.insert(schema.apiKeys).values({
        id: key.id,
        userId,
        name: key.name,
        prefix: key.prefix,
        tokenHash: key.tokenHash,
        createdAt: new Date(key.createdAt),
        lastUsedAt: key.lastUsedAt ? new Date(key.lastUsedAt) : null,
        revokedAt: key.revokedAt ? new Date(key.revokedAt) : null,
      });
    },

    async listApiKeys(userId) {
      const rows = await db
        .select({
          id: schema.apiKeys.id,
          userId: schema.apiKeys.userId,
          name: schema.apiKeys.name,
          prefix: schema.apiKeys.prefix,
          tokenHash: schema.apiKeys.tokenHash,
          createdAt: schema.apiKeys.createdAt,
          lastUsedAt: schema.apiKeys.lastUsedAt,
          revokedAt: schema.apiKeys.revokedAt,
        })
        .from(schema.apiKeys)
        .where(eq(schema.apiKeys.userId, asUuid(userId)))
        .orderBy(desc(schema.apiKeys.createdAt));
      return rows.map(toApiKey);
    },

    async countActiveApiKeys(userId) {
      const rows = await db
        .select({ total: count() })
        .from(schema.apiKeys)
        .where(and(eq(schema.apiKeys.userId, asUuid(userId)), isNull(schema.apiKeys.revokedAt)));
      return Number(rows[0]?.total ?? 0);
    },

    async getApiKeyByHash(tokenHash) {
      if (!tokenHash) return undefined;
      const rows = await db
        .select()
        .from(schema.apiKeys)
        .where(eq(schema.apiKeys.tokenHash, tokenHash))
        .limit(1);
      return rows[0] ? toApiKey(rows[0]) : undefined;
    },

    async getApiKey(userId, keyId) {
      // A path segment that is not a UUID cannot name a row; asking Postgres
      // would raise a cast error instead of the 404 the caller expects.
      if (!UUID_PATTERN.test(keyId ?? "")) return undefined;
      const rows = await db
        .select()
        .from(schema.apiKeys)
        .where(and(eq(schema.apiKeys.id, keyId), eq(schema.apiKeys.userId, asUuid(userId))))
        .limit(1);
      return rows[0] ? toApiKey(rows[0]) : undefined;
    },

    async revokeApiKey(userId, keyId, at) {
      if (!UUID_PATTERN.test(keyId ?? "")) return false;
      const rows = await db
        .update(schema.apiKeys)
        .set({ revokedAt: new Date(at) })
        .where(
          and(
            eq(schema.apiKeys.id, keyId),
            eq(schema.apiKeys.userId, asUuid(userId)),
            isNull(schema.apiKeys.revokedAt),
          ),
        )
        .returning({ id: schema.apiKeys.id });
      return rows.length > 0;
    },

    async touchApiKey(keyId, at) {
      if (!keyId) return;
      await db.update(schema.apiKeys).set({ lastUsedAt: new Date(at) }).where(eq(schema.apiKeys.id, keyId));
    },

    async ready() {
      try {
        await client`select 1`;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`Cannot reach the Postgres database (${reason}). Check DATABASE_URL.`);
      }
    },

    async close() {
      await client.end({ timeout: 5 });
    },
  };
}
