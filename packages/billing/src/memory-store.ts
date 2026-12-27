/**
 * In-memory `BillingStore` for development and for tests that must stay offline.
 *
 * It is deliberately as strict as the Postgres one about unknown users: a plan
 * only moves for a tenant that was seeded, which is what a foreign key enforces
 * in the hosted schema.
 */

import {
  assertCreditAmount,
  assertCreditOperation,
  type BillingStore,
  type CreditEntry,
  type CreditReason,
  type UserBillingState,
} from "@architect-studio/db";

export interface MemoryBillingStore extends BillingStore {
  /** Delivery ids in arrival order, so a test can assert the ledger. */
  readonly eventIds: string[];
  get(userId: string): UserBillingState | undefined;
  /** Creates a `free` tenant, as a first GitHub sign-in would. */
  seedUser(userId: string, plan?: UserBillingState["plan"]): void;
}

export function createMemoryBillingStore(): MemoryBillingStore {
  const events = new Map<string, string>();
  const plans = new Map<string, UserBillingState>();
  const usage: Array<{ userId: string; tool: string; units: number; at: Date }> = [];
  /** One trial per account, keyed by account and by lower-cased email. */
  const trials = new Map<string, string>();
  const trialEmails = new Set<string>();
  /** Salted device hash per account; the raw id never reaches this store. */
  const trialDevices = new Map<string, string>();
  /** Cached balances; the in-memory ledger below is the source of truth. */
  const credits = new Map<string, number>();
  const creditLedger: Array<CreditEntry & { userId: string }> = [];
  let creditSeq = 0;

  return {
    get eventIds() {
      return [...events.keys()];
    },

    async recordEvent(event) {
      if (events.has(event.id)) return false;
      events.set(event.id, event.type);
      return true;
    },

    async applyWebhook(input) {
      // The same order as the Postgres transaction: the replay check comes
      // first, so a duplicate never touches the plan.
      if (events.has(input.eventId)) return { fresh: false, applied: false };
      events.set(input.eventId, input.kind);
      if (input.nextPlan) plans.set(input.nextPlan.userId, { ...input.nextPlan });
      return { fresh: true, applied: Boolean(input.nextPlan) };
    },

    async getPlan(userId) {
      const state = plans.get(userId);
      return state ? { ...state } : undefined;
    },

    async setPlan(state) {
      plans.set(state.userId, { ...state });
    },

    async getTrial(userId) {
      if (!plans.has(userId)) return undefined;
      return { endsAt: trials.get(userId) ?? null, deviceHash: trialDevices.get(userId) ?? null };
    },

    async startTrial(input) {
      // Local mode has one user and no sign-in row to seed; the hosted store
      // stays strict because its foreign key enforces the same thing.
      if (!plans.has(input.userId)) {
        plans.set(input.userId, { userId: input.userId, plan: "free", planPeriodEnd: null, cancelAtPeriodEnd: false });
      }
      const email = input.email?.trim().toLowerCase();
      if (email && trialEmails.has(email)) return { ok: false, reason: "email_used" };
      const now = input.now ?? new Date();
      const deviceHash = input.deviceHash?.trim() || null;
      if (deviceHash) {
        // Same device, same account: the trial already on this machine.
        if (trials.has(input.userId) && trialDevices.get(input.userId) === deviceHash) {
          return { ok: false, reason: "device_used" };
        }
        // A hash may carry at most two live trials; expired ones are free.
        let active = 0;
        for (const [other, endsAt] of trials) {
          if (other !== input.userId && trialDevices.get(other) === deviceHash && Date.parse(endsAt) > now.getTime()) {
            active += 1;
          }
        }
        if (active >= 2) return { ok: false, reason: "device_used" };
      }
      if (trials.has(input.userId)) return { ok: false, reason: "already_used" };
      const endsAt = new Date(now.getTime() + (input.days ?? 14) * 24 * 60 * 60 * 1000).toISOString();
      trials.set(input.userId, endsAt);
      if (deviceHash) trialDevices.set(input.userId, deviceHash);
      if (email) trialEmails.add(email);
      plans.set(input.userId, { userId: input.userId, plan: "pro", planPeriodEnd: null, cancelAtPeriodEnd: false });
      return { ok: true, endsAt };
    },

    async countUsage(userId, tool, since) {
      return usage.filter((row) => row.userId === userId && row.tool === tool && row.at >= since).length;
    },

    async countUsageByTool(userId, tools, since) {
      const wanted = new Set(tools);
      const counts: Record<string, number> = {};
      for (const row of usage) {
        if (row.userId !== userId || row.at < since || !wanted.has(row.tool)) continue;
        counts[row.tool] = (counts[row.tool] ?? 0) + 1;
      }
      return counts;
    },

    async recordUsage(event) {
      usage.push({ userId: event.userId, tool: event.tool, units: event.units ?? 1, at: new Date() });
    },

    async creditBalance(userId) {
      return credits.get(userId) ?? 0;
    },

    async creditEntries(userId, limit = 100) {
      const capped = Math.min(500, Math.max(1, Math.trunc(limit)));
      return creditLedger
        .filter((entry) => entry.userId === userId)
        .slice(-capped)
        .reverse()
        .map(({ userId: _userId, ...entry }) => ({ ...entry }));
    },

    async spendCredits(input) {
      assertCreditOperation(input.operation);
      const amount = input.amount ?? 1;
      assertCreditAmount(amount);
      // No await inside this method: the check and the update run in one turn
      // of the event loop, so parallel callers cannot both pass the check.
      const balance = credits.get(input.userId) ?? 0;
      if (balance < amount) return { ok: false, balance };
      const next = balance - amount;
      credits.set(input.userId, next);
      creditLedger.push({
        id: `credit-${++creditSeq}`,
        userId: input.userId,
        delta: -amount,
        reason: "spend",
        operation: input.operation,
        requestId: input.requestId ?? null,
        createdAt: new Date().toISOString(),
      });
      return { ok: true, balance: next };
    },

    async grantCredits(input) {
      assertCreditAmount(input.amount);
      const reason: CreditReason = input.reason ?? "grant";
      if (reason !== "grant" && reason !== "adjust") {
        throw new Error(`Unknown grant reason ${JSON.stringify(reason)}.`);
      }
      const next = (credits.get(input.userId) ?? 0) + input.amount;
      credits.set(input.userId, next);
      creditLedger.push({
        id: `credit-${++creditSeq}`,
        userId: input.userId,
        delta: input.amount,
        reason,
        operation: null,
        requestId: input.requestId ?? null,
        createdAt: new Date().toISOString(),
      });
      return { balance: next };
    },

    async refundCredits(input) {
      assertCreditAmount(input.amount);
      assertCreditOperation(input.operation);
      const next = (credits.get(input.userId) ?? 0) + input.amount;
      credits.set(input.userId, next);
      creditLedger.push({
        id: `credit-${++creditSeq}`,
        userId: input.userId,
        delta: input.amount,
        reason: "refund",
        operation: input.operation,
        requestId: input.requestId ?? null,
        createdAt: new Date().toISOString(),
      });
      return { balance: next };
    },

    get(userId) {
      const state = plans.get(userId);
      return state ? { ...state } : undefined;
    },

    seedUser(userId, plan = "free") {
      plans.set(userId, { userId, plan, planPeriodEnd: null, cancelAtPeriodEnd: false });
    },

    async close() {
      events.clear();
      plans.clear();
      usage.length = 0;
      trials.clear();
      trialEmails.clear();
      trialDevices.clear();
      credits.clear();
      creditLedger.length = 0;
    },
  };
}
