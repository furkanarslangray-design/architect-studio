# Resume state: P0.10 canvas interface

Not started. There is no `packages/web` and no screen; only the written spec.

## Evidence

- Plan: `docs/plan/batchV2/README.md:376` (P0.10) and the canvas sync
  contract row in the batch table.
- `packages/web` does not exist; `FRONTEND.md` is the interface contract.
- The plan table names `docs/contracts/canvas-sync.md`, but that path is not in
  the repository; the canvas contract lives in `FRONTEND.md`. Fix the stale row.
- P1.1 (studio extras), P2.3 (onboarding) and P1.2/P1.5 screens depend on it.

## What to do

Build the interface package on the existing HTTP contract: project list,
canvas, chat, generate and download, plus the e2e smoke from the plan.

## First three steps

1. Scaffold `packages/web` against `FRONTEND.md`, no new framework.
2. Wire the preview, generate and chat endpoints.
3. Add the canvas sync path and the e2e smoke.

## Tests that must be green

`packages/web/tests/*`, `tests/e2e/studio.spec.ts`, `app:test`, `db:test`,
`billing:test`, `docs:build`, `check:links`.

## Decision needed

Owner: confirm the framework choice; the repository has no UI dependency yet.
