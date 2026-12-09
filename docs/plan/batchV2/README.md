# Batch plan v2

The plan that replaces the v1 queue in [batches.md](../batches.md). Same rules, tighter order, and for
every batch a ready-to-paste instruction.

Status legend: `todo` - not started, `doing` - in progress, `blocked` - needs something only the owner
has, `done` - merged to `main` and green.

## Rules that every batch obeys

- One batch, one chat, one commit to `main`.
- A commit happens only when typecheck, the tests, `docs:build` and `check:links` are green.
- No force-push, no dismissal or silencing of a scanner finding.
- Feature freeze for launch: no new capability. Fixes, security, consistency and onboarding only.
- No new library unless it is required; any added library stays under 15 MB.
- Minimum CPU and network: only the affected Nx targets, no extra installs.
- Every batch ends with: what changed, the commit hash, the commands that passed, and anything the
  owner must do.

## The queue

| # | Batch | Status | Depends on | Size |
| --- | --- | --- | --- | --- |
| 1 | 4.6 - `npx` one-line install and `FRONTEND.md` | todo | - | ~45 min |
| 2 | 5a - documentation depth | todo | 1 | ~1 h |
| 3 | 5b - release 2.5.0 | todo | 2 | ~30 min |
| 4 | 3.5 - commercial path E2E against stubs | blocked (secrets stay with the owner) | 3 | ~2 h |
| 5 | 8 - quota limits over HTTP API and CLI | todo | 3 | ~2 h |
| 6 | 9 - quota limits over MCP, code and docs agree | todo | 5 | ~1.5 h |
| 7 | UI - the React and Tailwind interface | todo, always last | 1 | several hours |
| 8 | Ops - runbook, health check, backup drill | todo | 3 | ~1 h |

Batch 4.6 is the only one that is half done. Its work in progress: CLI `bin`, `files`, `engines`,
shebang, `scripts/check-npx.mjs`, `pnpm check:npx`, README quickstart. Still open: two smoke-test
errors and `FRONTEND.md`.

## 1. Batch 4.6 - `npx` one-line install and `FRONTEND.md`

Goal: `npx architect-studio` works from one line, and the interface has a written design contract.

Scope:
- `packages/cli/package.json`: `bin`, `files`, `engines.node`, `private` decision.
- `packages/app/src/cli-entry.ts` shebang and executable bit.
- Fix `module is not defined` in `cli.ts` and the `drizzle-orm` resolution inside `packages/cli`
  (workspace dependency, no new package).
- `FRONTEND.md` at the repository root.

`FRONTEND.md` must contain:
- Stack and tokens: React, TypeScript, Tailwind, CSS variables, light and dark palette, type scale,
  spacing, radius, motion durations.
- Component inventory: layout, navigation, card, table, form, toast, modal, empty and error states.
- Screens: generate form, architecture preview (Mermaid plus file tree), reverse/clone result,
  quota and plan panel with the `402` upgrade path, trial state, settings and API key, history.
- Per screen, the real handshake taken from `packages/app/src/server.ts` and `contract.ts`: method,
  path, request and response JSON, error codes (`400`, `401`, `402`, `403`, `409`, `429`, `5xx`),
  `Authorization: Bearer arch_live_*`, quota headers, and the EN/TR strings.
- WCAG AA contrast, keyboard order, focus, responsive breakpoints, reduced motion.
- Scope note: the interface itself is the UI batch, not this one.

Done when: `pnpm check:npx`, `pnpm typecheck`, the affected tests, `pnpm docs:build` and
`pnpm check:links` are green, and one commit is on `main`.

## 2. Batch 5a - documentation depth

Goal: the documentation explains the product, not only the commands.

Scope:
- Mermaid diagrams: system context, request path with quota check, MCP boundary, data model,
  release flow. Diagrams must render in the docs build.
- ADRs under `docs/decisions/`: quota storage, plan model, trial and HWID, MCP boundary, one-line
  install, Semgrep plus CodeQL.
- Scenarios: first run, quota exhausted, plan upgrade, trial expiry, MCP tool call refused, offline
  or unreachable state, recovery after a failed write.
- A short handbook: daily operation, incident basics, where the logs are.

Done when: `docs:build` and `check:links` are green, diagrams render, and one commit is on `main`.

## 3. Batch 5b - release 2.5.0

Goal: a cut release.

Scope: version bump in every package, `CHANGELOG.md` entry, tag `v2.5.0`, release notes, image built
and published by `release.yml`.

Done when: the release workflow is green, the tag exists, and the changelog matches the tag.

## 4. Batch 3.5 - commercial path E2E against stubs

Goal: the paid path is tested without real secrets.

Scope: Polar checkout, webhook, plan change, cancellation against a local stub; GitHub OAuth against a
stub; the real secrets stay out of the repository and out of CI.

Blocked on: the owner decides which parts are stubbed and which point at the live services.

Done when: the end-to-end test runs in CI with stubs and is green.

## 5. Batch 8 - quota limits over HTTP API and CLI

Goal: the limits in `packages/billing/src/entitlements.ts` are proven over the real API.

Scope: the `402` body, the reset date, the plan change mid-period, the boundary at N-1, N and N+1, and
two concurrent requests that must not both pass.

Done when: the table of plans and limits is matched by tests, and one commit is on `main`.

## 6. Batch 9 - quota limits over MCP

Goal: the same rules hold on the MCP surface.

Scope: quota, trial and HWID rules, rate and concurrency limits, and a test that the documentation
table equals the code constants.

Done when: the table test fails if either side changes alone, and one commit is on `main`.

## 7. UI batch - the React and Tailwind interface

Goal: the coloured interface described by `FRONTEND.md`.

Scope: React, TypeScript and Tailwind only, built from the tokens and components in `FRONTEND.md`, all
screens wired to the real endpoints, EN/TR, WCAG AA, dark and light.

Done when: every screen in `FRONTEND.md` exists, the API calls match the document, and the build,
lint and tests are green.

## 8. Ops batch - runbook, health, backup

Scope: `docs/plan/runbook.md` (release, rollback, incident), an external uptime check against
`/health`, one real Postgres dump and restore drill, Dependabot groups with patch auto-merge.

## Steps from the owner

Waiting for the next steps. Each step gets added here as a numbered batch with a scope, a done
criterion and a ready-to-paste instruction, then it takes its place in the queue above.

<!-- new steps go below this line -->
