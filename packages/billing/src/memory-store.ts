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
    },
  };
}
