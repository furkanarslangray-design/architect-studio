/**
 * The entitlement gate: one function, called by the HTTP routes and by the MCP
 * tools, that answers "may this account run this tool now?".
 *
 * Counting reads `usage_events` for the current UTC month and keeps a 30 s
 * `LruCache` of the count per `userId:action`, so a burst does not re-count on
 * every call. The cache is a tolerance, not a ledger: every allowed call
 * reserves one slot immediately, and the row is written only after the tool
 * succeeds. A failed call therefore costs one reservation until the entry
 * expires — the gate can be briefly strict, never generous.
 */

import { LruCache } from "@architect-studio/core";
import type { Plan, UsageStore } from "@architect-studio/db";

import {
  ACTION_FOR_TOOL,
  DEFAULT_QUOTAS,
  periodStart,
  periodEnd,
  upgradeFor,
  type GateDecision,
  type QuotaTable,
  type ToolName,
} from "./entitlements";
import { POLAR_EVENT_NAMES, type Meter } from "./meter";

export interface GateOptions {
  store: UsageStore;
  /** Defaults to `DEFAULT_QUOTAS`; the server passes `quotasFromEnv()`. */
  quotas?: QuotaTable;
  /** Polar checkout link a blocked client is pointed at. */
  checkoutUrl?: string;
  /** Absent keeps usage local: quota still works, nothing leaves the process. */
  meter?: Meter;
  now?: () => number;
  memoMs?: number;
  memoEntries?: number;
}

export interface Gate {
  authorize(who: { userId?: string; plan?: Plan }, tool: ToolName): Promise<GateDecision>;
  /** Call only after the tool succeeded; writes the row and queues the meter event. */
  record(userId: string, tool: ToolName, meta?: Record<string, unknown>): Promise<void>;
}

const DEFAULT_MEMO_MS = 30_000;
const DEFAULT_MEMO_ENTRIES = 1_000;

export function createGate(options: GateOptions): Gate {
  const quotas = options.quotas ?? DEFAULT_QUOTAS;
  const now = options.now ?? Date.now;
  const memo = new LruCache<string, number>({
    maxEntries: options.memoEntries ?? DEFAULT_MEMO_ENTRIES,
    ttlMs: options.memoMs ?? DEFAULT_MEMO_MS,
    now,
  });

  /**
   * `authorize` reads the memo, maybe counts the ledger, then reserves a slot.
   * Concurrent calls for one account and action would all read the old count
   * before any of them reserved, so a burst could spend the quota once per
   * request instead of once per slot. This queue serializes that
   * read-count-reserve window per key; the memo hit stays fast because the
   * entry is removed as soon as the last holder finishes.
   */
  const queues = new Map<string, Promise<void>>();

  async function serialize<T>(key: string, task: () => Promise<T>): Promise<T> {
    const previous = queues.get(key) ?? Promise.resolve();
    // `then(task, task)`: a failed predecessor must not cancel the next waiter.
    const result = previous.then(task, task);
    const tail = result.then(
      () => undefined,
      () => undefined,
    );
    queues.set(key, tail);
    try {
      return await result;
    } finally {
      // Only the last holder clears the key; a newer waiter already replaced it.
      if (queues.get(key) === tail) queues.delete(key);
    }
  }

  return {
    async authorize(who, tool) {
      const metered = ACTION_FOR_TOOL[tool];
      // Unlimited tools never touch the database.
      if (!metered) return { ok: true };
      if (!who.userId) return { ok: false, reason: "unauthenticated", tool };
      // Captured so the closure keeps the narrowed types.
      const action = metered;
      const userId = who.userId;

      return serialize(`${userId}:${action}`, async () => {
        const plan = who.plan ?? "free";
        const limit = quotas[plan][action];
        const key = `${userId}:${action}`;
        const cached = memo.get(key);
        const used = cached ?? (await options.store.countUsage(userId, tool, periodStart(now())));
        const deny = (reason: "quota_exhausted" | "plan_required"): GateDecision => ({
          ok: false,
          reason,
          tool,
          plan,
          action,
          limit,
          used,
          resetsAt: periodEnd(now()).toISOString(),
          upgrade: upgradeFor(plan),
          ...(options.checkoutUrl ? { checkoutUrl: options.checkoutUrl } : {}),
        });

        // A zero allowance is a plan boundary, not a used-up quota.
        if (limit <= 0) {
          memo.set(key, used);
          return deny("plan_required");
        }
        if (used >= limit) {
          memo.set(key, used);
          return deny("quota_exhausted");
        }
        memo.set(key, used + 1);
        return { ok: true };
      });
    },

    async record(userId, tool, meta) {
      await options.store.recordUsage({ userId, tool, meta });
      options.meter?.record({ name: POLAR_EVENT_NAMES[tool], userId, meta });
    },
  };
}
