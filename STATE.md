# Resume state: P0.7 credits

Not started. There is no credit balance, no reservation and no refund on a
failed provider call.

## Evidence

- Plan: `docs/plan/batchV2/README.md:338` (P0.7): atomic credit reservation
  before a call, a refund when the provider fails, one `402` shape.
- Missing: `packages/billing/src/credits.ts`, `packages/app/tests/credits.test.ts`,
  `packages/mcp/tests/tenancy.test.ts`.
- What exists: monthly per-plan quotas (`packages/billing/src/gate.ts`) and the
  hosted MCP transport; keys and the webhook ledger are in place.

## What to do

Add the credit ledger, reserve before a metered call, refund on provider
failure, expose the balance in the `402`, and keep it atomic per tenant.

## First three steps

1. Add the ledger table and the store methods.
2. Reserve and refund around the gate; keep the request path free of joins.
3. Add the empty-balance `402` and its upgrade link.

## Tests that must be green

`packages/billing/tests/credits.test.ts`, `packages/app/tests/credits.test.ts`,
`packages/mcp/tests/tenancy.test.ts`, `app:test`, `db:test`, `billing:test`,
`docs:build`, `check:links`.

## Decision needed

Owner: confirm whether credits replace the monthly quota or sit beside it.
