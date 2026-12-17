# ADR 0002: Credit ledger beside the monthly quota

## Context

Monthly quotas are per-plan counters and reset each period. Users need a way
to keep using a metered action after the monthly allowance runs out without
changing the plan or opening a new payment path. A separate balance must still
be auditable and safe under concurrent requests.

## Decision

- Keep credits **beside** the monthly quota, not instead of it: the gate spends
  the monthly quota first, then one credit if a balance exists, otherwise it
  returns `402 payment_required` with `reason: "credits_exhausted"`.
- Store the fast balance in `credit_balance` and the auditable entries in
  `credit_ledger` (`grant`, `spend`, `refund`, `adjust`), updated in one
  transaction with a conditional balance update.
- Use one cost constant, `CREDIT_COSTS`, in `packages/billing/src/credits.ts`.
- Expose the balance at `GET /api/credits` and log each spend as a structured
  `credit_spend` event with `requestId`.
- Keep the ledger in the tenant RLS boundary through migration
  `0007_credit_ledger.sql`.

## Consequences

- A retried call with the same `requestId` cannot spend twice; the ledger row
  carries the request id.
- Parallel requests cannot race the balance below zero.
- Credits are loaded or refunded by an operator/admin path; the payment flow is
  unchanged and the legal texts remain archived for a later rewrite.
- Details: [`../reference/credits.md`](../reference/credits.md).

## Status

Accepted.
