# Resume state: P0.4 paid path

Not started end to end. The webhook is hardened (S1), but no paid-path test
drives Polar through checkout to a plan change.

## Evidence

- Plan: `docs/plan/batchV2/README.md:331` (P0.4) and the "What is stubbed"
  section; Polar checkout and order events still run against a local stub.
- `tests/e2e/` does not exist; the plan names `tests/e2e/paid-path.spec.ts`.
- `packages/app/tests/billing.test.ts` does not exist.
- Shipped half: `packages/billing/src/webhooks.ts` and
  `packages/app/tests/webhooks.test.ts` (`a3c452a`).
- Owner action blocks the final step: the five Polar products and live keys.

## What to do

Drive the real handler with the provider's test mode: subscription active,
plan change, cancellation, refund; assert `users.plan` and the `402` upgrade
path.

## First three steps

1. Add the e2e harness with the test-mode secret and test products.
2. Cover active, updated, canceled and refunded in one flow.
3. Assert one credit per event and the upgrade link in a `402`.

## Tests that must be green

New `packages/app/tests/billing.test.ts` and `tests/e2e/paid-path.spec.ts`,
`app:test`, `db:test`, `billing:test`, `docs:build`, `check:links`.

## Decision needed

Owner: create the Polar test products and give the test-mode keys.
