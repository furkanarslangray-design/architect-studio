/**
 * Credit ledger contract shared by the memory store and the Postgres store.
 *
 * Credits sit beside the monthly quota: they are spent only when the quota is
 * already used up. The balance is cached in `credit_balance` and written in the
 * same transaction as the matching `credit_ledger` row; every spend is a
 * conditional update, so two concurrent requests cannot spend the same credit.
 */

export const CREDIT_REASONS = ["grant", "spend", "refund", "adjust"] as const;
export type CreditReason = (typeof CREDIT_REASONS)[number];

export const CREDIT_OPERATIONS = ["generate", "chat", "reverse"] as const;
export type CreditOperation = (typeof CREDIT_OPERATIONS)[number];

export interface CreditEntry {
  id: string;
  delta: number;
  reason: CreditReason;
  operation: CreditOperation | null;
  requestId: string | null;
  createdAt: string;
}

export interface CreditSpendInput {
  userId: string;
  operation: CreditOperation;
  /** Defaults to 1; the caller passes the single cost constant. */
  amount?: number;
  requestId?: string | null;
}

export type CreditSpendResult =
  | { ok: true; balance: number }
  | { ok: false; balance: number };

export interface CreditGrantInput {
  userId: string;
  amount: number;
  reason?: "grant" | "adjust";
  requestId?: string | null;
}

export interface CreditRefundInput {
  userId: string;
  amount: number;
  operation: CreditOperation;
  requestId?: string | null;
}

export interface CreditStore {
  /** Current balance; `0` for an unknown or malformed user id. */
  creditBalance(userId: string): Promise<number>;
  /** Newest-first ledger rows for one tenant. */
  creditEntries(userId: string, limit?: number): Promise<CreditEntry[]>;
  /** Atomically spend credits if the balance covers the cost. */
  spendCredits(input: CreditSpendInput): Promise<CreditSpendResult>;
  /** Manual/panel top-up: positive delta with reason `grant` or `adjust`. */
  grantCredits(input: CreditGrantInput): Promise<{ balance: number }>;
  /** Refund a spend; positive delta with reason `refund`. */
  refundCredits(input: CreditRefundInput): Promise<{ balance: number }>;
}

export function assertCreditAmount(amount: number): void {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error("Credit amount must be a positive integer.");
  }
}

export function assertCreditOperation(operation: string): asserts operation is CreditOperation {
  if (!(CREDIT_OPERATIONS as readonly string[]).includes(operation)) {
    throw new Error(`Unknown credit operation ${JSON.stringify(operation)}.`);
  }
}
