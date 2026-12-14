# Resume state: S4 sandbox limits

Partly started: the 30-second job timeout exists. The fixed container flags and
the scanner limits do not.

## Evidence

- Plan: `docs/plan/batchV2/README.md` (S4 section).
- Timeout already in code: `packages/sandbox/src/index.ts:268` and `:532`
  (`options.timeoutMs ?? 30_000`).
- Missing files the plan names: `packages/core/src/sandbox.ts`,
  `packages/core/src/scan.ts`; tests `sandbox-limits.test.ts` and
  `scan-limits.test.ts`.
- No `--memory`, `--cpus`, `--pids-limit`, `--network=none`, `--read-only` or
  tmpfs flags in the sandbox package; no 5.000-file, 1 MB, depth-12 scan cap.

## What to do

Fix and test the container flags, cap the repository scanner (files, size,
depth, no symlink follow, skip `node_modules`/`.git`/binary), keep the 30 s
abort, and count an aborted run against the quota.

## First three steps

1. Add the flag set and a test that a bigger memory request is killed and named.
2. Add the scan limits and the file-limit error.
3. Record the aborted run in the quota meter.

## Tests that must be green

`packages/core/tests/sandbox-limits.test.ts`,
`packages/core/tests/scan-limits.test.ts`, `app:test`, `db:test`,
`billing:test`, `docs:build`, `check:links`.

## Decision needed

None. The limits are fixed in the S4 plan section.
