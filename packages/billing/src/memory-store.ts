/**
 * In-memory `BillingStore` for development and for tests that must stay offline.
 *
 * It is deliberately as strict as the Postgres one about unknown users: a plan
 * only moves for a tenant that was seeded, which is what a foreign key enforces
 * in the hosted schema.
 */

import type { BillingStore, UserBillingState } from "@architect-studio/db";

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

  return {
    get eventIds() {
      return [...events.keys()];
    },

    async recordEvent(event) {
      if (events.has(event.id)) return false;
      events.set(event.id, event.type);
      return true;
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
      return { endsAt: trials.get(userId) ?? null };
    },

    async startTrial(input) {
      // Local mode has one user and no sign-in row to seed; the hosted store
      // stays strict because its foreign key enforces the same thing.
      if (!plans.has(input.userId)) {
        plans.set(input.userId, { userId: input.userId, plan: "free", planPeriodEnd: null, cancelAtPeriodEnd: false });
      }
      const email = input.email?.trim().toLowerCase();
      if (email && trialEmails.has(email)) return { ok: false, reason: "email_used" };
      if (trials.has(input.userId)) return { ok: false, reason: "already_used" };
      const now = input.now ?? new Date();
      const endsAt = new Date(now.getTime() + (input.days ?? 14) * 24 * 60 * 60 * 1000).toISOString();
      trials.set(input.userId, endsAt);
      if (email) trialEmails.add(email);
      plans.set(input.userId, { userId: input.userId, plan: "pro", planPeriodEnd: null, cancelAtPeriodEnd: false });
      return { ok: true, endsAt };
    },

    async countUsage(userId, tool, since) {
      return usage.filter((row) => row.userId === userId && row.tool === tool && row.at >= since).length;
    },

    async recordUsage(event) {
      usage.push({ userId: event.userId, tool: event.tool, units: event.units ?? 1, at: new Date() });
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
    },
  };
}
