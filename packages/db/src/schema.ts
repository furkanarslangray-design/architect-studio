/**
 * Drizzle schema for the hosted, multi-tenant deployment.
 *
 * The sqlite store in `packages/app/src/store.ts` is the local, single-tenant
 * history and keeps its own `PRAGMA user_version` migrations; this schema is the
 * hosted one and evolves only through `drizzle-kit generate` output in
 * `packages/db/drizzle/`. Nothing here is imported by the sqlite path.
 *
 * Every tenant-owned table carries `user_id` because every hosted query is
 * scoped by it (see `store.ts`); an index that does not start with `user_id` or
 * `project_id` would be dead weight at this size.
 */

import type { ArchState } from "@architect-studio/core";
import { sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    githubId: text("github_id"),
    githubLogin: text("github_login"),
    /** Unique when set: one account per address, and a null row is a GitHub-only account. */
    email: text("email"),
    /** Display name the account owner can edit in settings. */
    name: text("name"),
    /** Interface locale chosen in settings (one of the eight supported tags). */
    locale: text("locale"),
    /** `scrypt$N$r$p$salt$digest`; null for an account that never set a password. */
    passwordHash: text("password_hash"),
    /** Denormalized cache of billing state; `billing` is the only writer. */
    plan: text("plan").notNull().default("free"),
    planPeriodEnd: timestamp("plan_period_end", { withTimezone: true }),
    /** Set by `subscription.canceled`: the plan runs until `plan_period_end`. */
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    /**
     * 14-day pro trial, no card. Set once and never cleared: a non-null value
     * is what makes a second trial on the same account impossible, and the
     * expiry is what moves the account back to `free` without touching data.
     */
    trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
    /**
     * Salted HMAC of the client-chosen device id, never the raw value. At most
     * two trials may be active per hash; once every trial on a hash expired the
     * hash is free again.
     */
    trialDeviceHash: text("trial_device_hash"),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("users_github_id_key").on(table.githubId),
    uniqueIndex("users_email_key").on(table.email),
    index("users_trial_device_hash_idx").on(table.trialDeviceHash),
  ],
);

export const apiKeys = pgTable(
  "api_keys",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull().default(""),
    /** First 12 characters of the token, so a key is identifiable without being recoverable. */
    prefix: text("prefix").notNull(),
    /** sha256 hex of the full token; the plaintext is never stored or logged. */
    tokenHash: text("token_hash").notNull(),
    createdAt: createdAt(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("api_keys_token_hash_key").on(table.tokenHash),
    index("api_keys_prefix_idx").on(table.prefix),
    index("api_keys_by_user").on(table.userId),
  ],
);

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: createdAt(),
  },
  (table) => [index("projects_by_user").on(table.userId, table.createdAt)],
);

export const revisions = pgTable(
  "revisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    stateJson: jsonb("state_json").$type<ArchState>().notNull(),
    message: text("message").notNull().default(""),
    source: text("source").notNull().default("manual"),
    createdAt: createdAt(),
  },
  (table) => [index("revisions_by_project").on(table.projectId, table.createdAt)],
);

export const packages = pgTable(
  "packages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    revisionId: uuid("revision_id"),
    sha256: text("sha256").notNull(),
    bytes: integer("bytes").notNull(),
    /** Object-storage key; null until the archive is uploaded, and unused by sqlite. */
    objectKey: text("object_key"),
    createdAt: createdAt(),
  },
  (table) => [index("packages_by_project").on(table.projectId, table.createdAt)],
);

/**
 * One browser session per row. Only the SHA-256 of the cookie token is stored, so
 * a dump cannot be replayed, and `revoked_at` is what a sign-out writes.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    createdAt: createdAt(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_key").on(table.tokenHash),
    index("sessions_by_user").on(table.userId, table.expiresAt),
  ],
);

/** Registered dynamic clients (RFC 7591). Count and field length are capped by the route. */
export const oauthClients = pgTable("oauth_clients", {
  clientId: text("client_id").primaryKey(),
  clientName: text("client_name").notNull().default(""),
  redirectUris: jsonb("redirect_uris").$type<string[]>().notNull(),
  ip: text("ip"),
  createdAt: createdAt(),
});

/** Only hashes are stored, so a database dump never yields a usable token. */
export const oauthTokens = pgTable(
  "oauth_tokens",
  {
    tokenHash: text("token_hash").primaryKey(),
    clientId: text("client_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scopes: jsonb("scopes").$type<string[]>().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    refreshHash: text("refresh_hash"),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => [index("oauth_tokens_by_user").on(table.userId)],
);

/**
 * Webhook replay guard: the provider event id is the primary key and the row
 * is written in the same transaction as the plan change it causes.
 */
export const processedWebhooks = pgTable("processed_webhooks", {
  eventId: text("event_id").primaryKey(),
  kind: text("kind").notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  outcome: text("outcome").notNull(),
  /**
   * Null for an event that names no account (the shared replay guard). Set when
   * the event changed one tenant's plan, so row level security scopes it.
   */
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
});

/** Source of truth for quota counting; every tool call appends one row. */
export const usageEvents = pgTable(
  "usage_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tool: text("tool").notNull(),
    units: integer("units").notNull().default(1),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (table) => [index("usage_by_user").on(table.userId, table.createdAt)],
);

/**
 * Cached credit balance per tenant. The ledger below is the source of truth; this
 * row exists so a spend can be one conditional `UPDATE ... WHERE balance >= cost`
 * in the same transaction as the ledger row, which makes concurrent spends safe.
 */
export const creditBalances = pgTable(
  "credit_balance",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    balance: integer("balance").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check("credit_balance_nonnegative", sql`${table.balance} >= 0`)],
);

/** Append-only credit ledger: positive delta is a grant/refund, negative is a spend. */
export const creditLedger = pgTable(
  "credit_ledger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    delta: integer("delta").notNull(),
    reason: text("reason").notNull(),
    operation: text("operation"),
    requestId: text("request_id"),
    createdAt: createdAt(),
  },
  (table) => [
    index("credit_ledger_by_user").on(table.userId, table.createdAt),
    check("credit_ledger_delta_nonzero", sql`${table.delta} <> 0`),
    check("credit_ledger_reason_valid", sql`${table.reason} in ('grant', 'spend', 'refund', 'adjust')`),
    check(
      "credit_ledger_operation_valid",
      sql`${table.operation} is null or ${table.operation} in ('generate', 'chat', 'reverse')`,
    ),
  ],
);

/**
 * Shared rate-limit counters (migration `0010_rate_limit.sql`): two app
 * instances count one window instead of each keeping its own. Deliberately
 * outside tenant isolation: the key is an address plus a token hash and no row
 * names a user.
 */
export const rateLimitHits = pgTable(
  "rate_limit_hits",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    hits: integer("hits").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.key, table.windowStart] })],
);

/**
 * Persistent reverse job queue (migration `0011_jobs.sql`). `payload` never
 * stores an API key; workers claim rows with `FOR UPDATE SKIP LOCKED` and hold
 * a renewable lease (`lease_owner`, `lease_expires_at`).
 */
export const reverseJobs = pgTable(
  "reverse_jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    idempotencyKey: text("idempotency_key"),
    payload: jsonb("payload").notNull().default(sql`'{}'::jsonb`),
    state: text("state").notNull().default("queued"),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    runAfter: timestamp("run_after", { withTimezone: true }).notNull().defaultNow(),
    leaseOwner: text("lease_owner"),
    leaseExpiresAt: timestamp("lease_expires_at", { withTimezone: true }),
    lastError: text("last_error"),
    events: jsonb("events").notNull().default(sql`'[]'::jsonb`),
    createdAt: createdAt(),
    updatedAt: createdAt(),
  },
  (table) => [
    uniqueIndex("reverse_jobs_user_idempotency_key").on(table.userId, table.idempotencyKey),
    index("reverse_jobs_claim_idx").on(table.state, table.runAfter, table.leaseExpiresAt),
    index("reverse_jobs_by_user").on(table.userId, table.createdAt),
    check("reverse_jobs_state_valid", sql`${table.state} in ('queued', 'running', 'done', 'error')`),
    check("reverse_jobs_attempts_valid", sql`${table.attempts} >= 0 and ${table.maxAttempts} >= 1`),
  ],
);

export const schema = {
  users,
  apiKeys,
  sessions,
  projects,
  revisions,
  packages,
  oauthClients,
  oauthTokens,
  processedWebhooks,
  usageEvents,
  creditBalances,
  creditLedger,
  rateLimitHits,
  reverseJobs,
};
