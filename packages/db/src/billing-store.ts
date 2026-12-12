/**
 * Durable billing state: the webhook ledger and the cached plan on `users`.
 *
 * Two invariants drive this file:
 *
 * 1. **A webhook may be delivered more than once.** Polar retries, so the
 *    `processed_webhooks` primary key is the dedupe: `recordEvent` reports
 *    whether the row is new, and a replay never touches a plan.
 * 2. **`users` is the read model.** Every entitlement check reads one row, so a
 *    transition is a single update — no joins, no vendor round-trip.
 */

import { and, eq, gt, gte, isNotNull, isNull, ne, sql } from "drizzle-orm";

import * as schema from "./schema";
import { createTenantDatabase } from "./tenant";
import { parsePlan } from "./types";
import type { Plan, UserBillingState } from "./types";

/** What the entitlement gate needs: one count, and one row per successful call. */
export interface UsageStore {
  /** Rows appended for one tool since `since`; `usage_events` is the only source. */
  countUsage(userId: string, tool: string, since: Date): Promise<number>;
  recordUsage(event: {
    userId: string;
    tool: string;
    units?: number;
    meta?: Record<string, unknown>;
  }): Promise<void>;
}

export interface WebhookApplyInput {
  eventId: string;
  kind: string;
  /** What the fresh delivery did: `applied`, `ignored` or `refunded`. */
  outcome: string;
  /** The paid entitlement to write in the same transaction, when there is one. */
  nextPlan?: UserBillingState;
}

export interface WebhookApplyResult {
  /** `false` when this event id was already processed (a replay). */
  fresh: boolean;
  applied: boolean;
}

export interface BillingStore extends UsageStore {
  /**
   * Records one webhook delivery. Resolves `true` for a new event id and
   * `false` when it was already applied (a replay must be a no-op).
   */
  recordEvent(event: { id: string; type: string }): Promise<boolean>;
  /**
   * The webhook path: the event row and the plan change it causes commit or
   * roll back together, so a replay can never credit twice and a failure can
   * never leave a credit without its event row.
   */
  applyWebhook(input: WebhookApplyInput): Promise<WebhookApplyResult>;
  getPlan(userId: string): Promise<UserBillingState | undefined>;
  setPlan(state: UserBillingState): Promise<void>;
  /** The trial already attached to an account, or `undefined` for no such user. */
  getTrial(userId: string): Promise<TrialState | undefined>;
  /** Starts the one card-less trial the account may ever have. */
  startTrial(input: StartTrialInput): Promise<StartTrialResult>;
  close(): Promise<void>;
}

/** One account's trial window; `endsAt` is null until a trial is claimed. */
export interface TrialState {
  endsAt: string | null;
  /** Salted device fingerprint claimed with the trial, if any. */
  deviceHash: string | null;
}

export interface StartTrialInput {
  userId: string;
  /** Lower-cased before the uniqueness check: one trial per address. */
  email?: string | null;
  /** Salted device fingerprint; the raw id never reaches the store. */
  deviceHash?: string | null;
  /** Defaults to 14. */
  days?: number;
  /** Injectable clock: the suite moves time instead of sleeping. */
  now?: Date;
}

export type StartTrialResult =
  | { ok: true; endsAt: string }
  | { ok: false; reason: "already_used" | "email_used" | "device_used" | "unknown_user" };

export interface PostgresBillingStoreOptions {
  /** `postgres://user:pass@host:5432/db`; normally `APP_DATABASE_URL`. */
  connectionString: string;
  /** Pool size; billing sees one webhook at a time, so a small pool is right. */
  max?: number;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_POOL_SIZE = 5;

/**
 * A stored plan the product no longer sells (`byok`, `managed`) throws with the
 * value and the known list, so a bad row is visible instead of becoming `free`.
 */
function asPlan(value: unknown): Plan {
  return parsePlan(value);
}

function toIso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

export function createPostgresBillingStore(options: PostgresBillingStoreOptions): BillingStore {
  const connectionString = options.connectionString?.trim();
  if (!connectionString) {
    throw new Error("createPostgresBillingStore needs a connection string; set DATABASE_URL.");
  }

  // Loaded here so an sqlite-only deployment never opens a socket.
  const tenants = createTenantDatabase({ connectionString, max: options.max ?? DEFAULT_POOL_SIZE });
  const db = tenants.db;

  return {
    async recordEvent(event) {
      // The shared replay guard: a signed event that names no account.
      const rows = await tenants.withPublic((tx) =>
        tx
          .insert(schema.processedWebhooks)
          .values({ eventId: event.id, kind: event.type, outcome: "received" })
          .onConflictDoNothing({ target: schema.processedWebhooks.eventId })
          .returning({ eventId: schema.processedWebhooks.eventId }),
      );
      return rows.length > 0;
    },

    async applyWebhook(input) {
      const run = async (tx: Parameters<Parameters<typeof tenants.withPublic>[0]>[0]) => {
        const rows = await tx
          .insert(schema.processedWebhooks)
          .values({
            eventId: input.eventId,
            kind: input.kind,
            outcome: input.outcome,
            userId: input.nextPlan?.userId ?? null,
          })
          .onConflictDoNothing({ target: schema.processedWebhooks.eventId })
          .returning({ eventId: schema.processedWebhooks.eventId });
        if (rows.length === 0) return { fresh: false, applied: false };
        if (input.nextPlan) {
          await tx
            .update(schema.users)
            .set({
              plan: input.nextPlan.plan,
              planPeriodEnd: input.nextPlan.planPeriodEnd ? new Date(input.nextPlan.planPeriodEnd) : null,
              cancelAtPeriodEnd: input.nextPlan.cancelAtPeriodEnd,
            })
            .where(eq(schema.users.id, input.nextPlan.userId));
        }
        return { fresh: true, applied: Boolean(input.nextPlan) };
      };
      // A row that carries a tenant id may only be written with that tenant set.
      return input.nextPlan
        ? tenants.withTenant(input.nextPlan.userId, run)
        : tenants.withPublic(run);
    },

    async getPlan(userId) {
      const id = userId?.trim() ?? "";
      if (!UUID_PATTERN.test(id)) return undefined;
      const rows = await db
        .select({
          plan: schema.users.plan,
          planPeriodEnd: schema.users.planPeriodEnd,
          cancelAtPeriodEnd: schema.users.cancelAtPeriodEnd,
        })
        .from(schema.users)
        .where(eq(schema.users.id, id))
        .limit(1);
      const row = rows[0];
      if (!row) return undefined;
      return {
        userId: id,
        plan: asPlan(row.plan),
        planPeriodEnd: toIso(row.planPeriodEnd),
        cancelAtPeriodEnd: row.cancelAtPeriodEnd,
      };
    },

    async setPlan(state) {
      await db
        .update(schema.users)
        .set({
          plan: state.plan,
          planPeriodEnd: state.planPeriodEnd ? new Date(state.planPeriodEnd) : null,
          cancelAtPeriodEnd: state.cancelAtPeriodEnd,
        })
        .where(eq(schema.users.id, state.userId));
    },

    async getTrial(userId) {
      const id = userId?.trim() ?? "";
      if (!UUID_PATTERN.test(id)) return undefined;
      const rows = await db
        .select({
          trialEndsAt: schema.users.trialEndsAt,
          trialDeviceHash: schema.users.trialDeviceHash,
        })
        .from(schema.users)
        .where(eq(schema.users.id, id))
        .limit(1);
      const row = rows[0];
      if (!row) return undefined;
      return { endsAt: toIso(row.trialEndsAt), deviceHash: row.trialDeviceHash ?? null };
    },

    async startTrial(input) {
      const id = input.userId?.trim() ?? "";
      if (!UUID_PATTERN.test(id)) return { ok: false, reason: "unknown_user" };
      const now = input.now ?? new Date();
      const endsAt = new Date(now.getTime() + (input.days ?? 14) * 24 * 60 * 60 * 1000);
      const email = input.email?.trim().toLowerCase() || null;
      if (email) {
        const claimed = await db
          .select({ id: schema.users.id })
          .from(schema.users)
          .where(and(eq(schema.users.email, email), isNotNull(schema.users.trialEndsAt)))
          .limit(1);
        if (claimed.length > 0) return { ok: false, reason: "email_used" };
      }
      const deviceHash = input.deviceHash?.trim() || null;
      if (deviceHash) {
        const [own] = await db
          .select({
            trialEndsAt: schema.users.trialEndsAt,
            trialDeviceHash: schema.users.trialDeviceHash,
          })
          .from(schema.users)
          .where(eq(schema.users.id, id))
          .limit(1);
        if (!own) return { ok: false, reason: "unknown_user" };
        // The same machine already claimed this account's trial.
        if (own.trialEndsAt && own.trialDeviceHash === deviceHash) {
          return { ok: false, reason: "device_used" };
        }
        const [live] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(schema.users)
          .where(
            and(
              eq(schema.users.trialDeviceHash, deviceHash),
              isNotNull(schema.users.trialEndsAt),
              gt(schema.users.trialEndsAt, now),
              ne(schema.users.id, id),
            ),
          );
        // At most two live trials per fingerprint; expired ones are free.
        if ((live?.count ?? 0) >= 2) return { ok: false, reason: "device_used" };
      }
      // The condition on `trial_ends_at` is the race-free gate: a second
      // claimant updates no row, so concurrent requests cannot both win.
      const rows = await db
        .update(schema.users)
        .set({ plan: "pro", planPeriodEnd: null, trialEndsAt: endsAt, trialDeviceHash: deviceHash })
        .where(and(eq(schema.users.id, id), isNull(schema.users.trialEndsAt)))
        .returning({ id: schema.users.id });
      if (rows.length === 0) {
        const [user] = await db
          .select({ id: schema.users.id })
          .from(schema.users)
          .where(eq(schema.users.id, id))
          .limit(1);
        return { ok: false, reason: user ? "already_used" : "unknown_user" };
      }
      return { ok: true, endsAt: endsAt.toISOString() };
    },

    async countUsage(userId, tool, since) {
      const id = userId?.trim() ?? "";
      if (!UUID_PATTERN.test(id)) return 0;
      const rows = await tenants.withTenant(id, (tx) =>
        tx
          .select({ count: sql<number>`count(*)::int` })
          .from(schema.usageEvents)
          .where(
            and(
              eq(schema.usageEvents.userId, id),
              eq(schema.usageEvents.tool, tool),
              gte(schema.usageEvents.createdAt, since),
            ),
          ),
      );
      return rows[0]?.count ?? 0;
    },

    async recordUsage(event) {
      const id = event.userId?.trim() ?? "";
      if (!UUID_PATTERN.test(id)) return;
      await tenants.withTenant(id, (tx) =>
        tx.insert(schema.usageEvents).values({
          userId: id,
          tool: event.tool,
          units: event.units ?? 1,
          meta: event.meta ?? null,
        }),
      );
    },

    close: () => tenants.close(),
  };
}
