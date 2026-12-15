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
import { parsePlan } from "@architect-studio/db";
import type { CreditStore, Plan, UsageStore } from "@architect-studio/db";

import {
  ACTION_FOR_TOOL,
  DEFAULT_QUOTAS,
  evaluateQuota,
  periodStart,
  type GateAllowed,
  type GateDecision,
  type QuotaTable,
  type ToolName,
} from "./entitlements";
import { CREDIT_COSTS, creditOperationForAction } from "./credits";
import { POLAR_EVENT_NAMES, type Meter } from "./meter";

export interface GateOptions {
  store: UsageStore & CreditStore;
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
  authorize(
    who: { userId?: string; plan?: Plan; requestId?: string },
    tool: ToolName,
  ): Promise<GateDecision>;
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

      // A retired or mistyped plan string is refused here, not read as `free`.
      const plan = who.plan === undefined ? "free" : parsePlan(who.plan);

      return serialize(`${userId}:${action}`, async () => {
        const limit = quotas[plan]?.[action];
        if (limit === undefined) {
          throw new Error(`Quota table has no ${action} allowance for plan ${JSON.stringify(plan)}.`);
        }
        const key = `${userId}:${action}`;
        const cached = memo.get(key);
        const used = cached ?? (await options.store.countUsage(userId, tool, periodStart(now())));
        const decision = evaluateQuota({
          tool,
          plan,
          action,
          limit,
          used,
          now: now(),
          ...(options.checkoutUrl ? { checkoutUrl: options.checkoutUrl } : {}),
        });
        if (decision.ok) {
          // An allowed call reserves its own monthly slot.
          memo.set(key, used + 1);
          return decision;
        }
        // Quota is used up: try credits only for the three credit operations.
        // `plan_required` (zero allowance) never reaches the credit fallback.
        const operation = decision.reason === "quota_exhausted" ? creditOperationForAction(action) : undefined;
        if (operation) {
          const amount = CREDIT_COSTS[operation];
          const spent = await options.store.spendCredits({
            userId,
            operation,
            amount,
            requestId: who.requestId ?? null,
          });
          if (spent.ok) {
            memo.set(key, used);
            const allowed: GateAllowed = {
              ok: true,
              via: "credit",
              action,
              operation,
              creditsSpent: amount,
              creditBalance: spent.balance,
            };
            return allowed;
          }
          memo.set(key, used);
          return { ...decision, reason: "credits_exhausted" };
        }
        // A refusal keeps the count.
        memo.set(key, used);
        return decision;
      });
    },

    async record(userId, tool, meta) {
      await options.store.recordUsage({ userId, tool, meta });
      options.meter?.record({ name: POLAR_EVENT_NAMES[tool], userId, meta });
    },
  };
}
