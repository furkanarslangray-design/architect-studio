# Batch plan v2

The single queue for the commercial launch and the work after it. It merges:

- the v1 queue in [../batches.md](../batches.md),
- the owner's master roadmap (phases 1 to 4 of the SaaS plan),
- the open items from the earlier batches.

Duplicates are merged into one row. Conflicts with the rules are named, not hidden.

## Rules that every batch obeys

- One batch, one chat, one commit to `main`.
- Commit only when typecheck, the tests, `docs:build` and `check:links` are green.
- No force-push. No scanner finding is dismissed or silenced.
- **Feature freeze until launch.** Only fixes, security, consistency and onboarding.
- No new library unless it is required. Any added library stays under 15 MB.
- Minimum CPU and network: only the affected Nx targets, no extra installs.
- Every batch ends with: what changed, the commit hash, the commands that passed, and what the owner
  must do.

## Where the master roadmap lands

| Roadmap item | Verdict | Place in this plan |
| --- | --- | --- |
| 1.1 Remote MCP, multi-tenant, `/api/keys`, rate limit, isolation | Partly a duplicate. `ARCHITECT_REMOTE_MODE` was deferred, keys and quotas already exist. The missing parts are real launch scope. | P0.7 |
| 1.2 Hybrid pricing, Polar, BYOK, credit reserve and refund, idempotency | Duplicate of the Polar and quota work, plus two new mechanics | P0.4, P0.5, P0.7 |
| 1.3 Web studio, Mermaid, Prisma, OpenAPI, chat, MCP setup guide | The shell is the UI batch. The chat panel and the setup guide are new. | P0.10, then P1.1 |
| 2.1 Task orchestrator over MCP with live board | New feature, after launch | P1.2 |
| 2.2 Architecture time machine, migration risk | New, but it reuses the existing diff path | P1.3 |
| 2.3 One-click GitHub repo, Docker and Terraform | New, needs the OAuth work from P0.4 | P1.4 |
| 3.1 Repository health score and debt score | New, reuses `repoToState` | P1.5 |
| 3.2 Monthly cloud cost estimator | New, and the cheapest feature of the set | P1.6 |
| 3.3 Log diagnosis endpoint and white-label PDF proposal | New, needs a PDF library inside the size rule | P1.7 |
| 4. Semgrep secret rules, golden corpus, contract tests, hourly synthetic monitor | Semgrep exists. The rest splits into a gate batch and the ops batch. | P0.8, P0.9 |

## Conflicts and calls

- The roadmap adds seven features. They break the freeze, so they all sit in Phase 1, after the
  release. Launch stays stable.
- The roadmap opens three new packages: `packages/web`, `packages/generators`, `packages/packager`.
  Each one is a separate batch with its own size check. A PDF library and a Terraform binary are the
  two heavy additions; both stay behind one CI job and are measured before they are added.
- Phase 4 wants secret scanning for keys and tokens. Part of it is a Semgrep rule set, part is a test
  that reads errors and archives. Both are cheap and belong before launch.
- The hourly synthetic monitor in Phase 4 is the same job as the uptime check already suggested. One
  batch, not two.

## Phase 0 - launch (in this order)

### P0.1 - Batch 4.6: one-line install and `FRONTEND.md`
Status: half done.
Already on disk: CLI `bin`, `files`, `engines`, shebang, `scripts/check-npx.mjs`, `pnpm check:npx`,
README quickstart.
Open: `module is not defined` in `cli.ts`, the `drizzle-orm` resolution inside `packages/cli`, and
`FRONTEND.md`.
`FRONTEND.md` covers: stack and tokens, light and dark palette, type scale, spacing, components,
every screen, the real handshakes from `server.ts` and `contract.ts`, error codes, auth header, quota
headers, EN and TR strings, WCAG AA, breakpoints, motion, and the note that the interface is P0.10.
Done when `pnpm check:npx`, typecheck, the affected tests, `docs:build` and `check:links` are green and
one commit is on `main`.

### P0.2 - Batch 5a: documentation depth
Mermaid diagrams (context, request path with the quota check, MCP boundary, data model, release flow),
ADRs in `docs/decisions/`, scenarios (first run, quota empty, upgrade, trial expiry, refused MCP call,
offline, recovery after a failed write), and a short handbook.
Done when the diagrams render in the built site and the links are clean.

### P0.3 - Batch 5b: release 2.5.0
Version bump in every package, `CHANGELOG.md` entry, tag `v2.5.0`, release notes, image published by
`release.yml`. No code change.
Done when the release workflow is green and the tag matches the changelog.

### P0.4 - Batch 3.5: paid path end to end against stubs
Polar checkout, `order.paid` and `subscription.updated` webhooks, plan change, cancellation, and
GitHub OAuth, all against local stubs. Real secrets stay outside the repository and outside CI.
This is where the OAuth token is first stored encrypted and used once, which P1.4 later needs.
Blocked on: the owner says which parts are stubbed.
Done when the end-to-end test runs in CI with the stubs and is green.

### P0.5 - Batch 8: quotas over HTTP API and CLI
The `402` body, the reset date, a plan change mid-period, the boundary at N-1, N and N+1, and two
concurrent requests that must not both pass.
Done when the table of plans and limits is matched by tests.

### P0.6 - Batch 9: quotas over MCP, code and docs agree
Quota, trial and HWID rules, rate and concurrency limits, and a table test that fails if the code and
the documentation drift apart.
Done when that test exists and is green.

### P0.7 - Batch 10: hosted MCP for many tenants, keys and credits
This is the launch-critical part of roadmap 1.1 and 1.2 that does not exist yet.
- `/api/keys`: create, list and revoke an `arch_live_*` key.
- Per-key rate limit and `tenant_id` isolation applied to every MCP tool: `architect_generate`,
  `architect_preview`, `architect_validate`, `architect_reverse_engineer`.
- Atomic credit reservation before a call and a refund when the provider fails.
- One `402` shape for an empty balance, with the upgrade link inside it.
- Webhook idempotency: the same `order.paid` twice must not add credit twice.
- Plans: Free (deterministic and a limited preview), BYOK Pro (unlimited with the user's key),
  Managed Pro (monthly credit).
Tests: an invalid or revoked key gives `401`; one tenant reading another tenant's `projectId` gives
`403`; `architect_reverse_engineer` on a remote server refuses local paths with `path_not_allowed`;
a provider `502` or timeout returns the reserved credit; a user with a zero balance and no key gets
`402`.
Done when all of these tests pass and one commit is on `main`.

### P0.8 - Batch 11: secret gate and contract tests
- Semgrep rules that fail the build if a GitHub token, a Polar key, an `arch_live_*` key or a BYOK key
  can reach a log line, an error body, a ZIP archive or a PDF.
- OpenAPI contract tests for every public endpoint, including `/api/keys`.
- A golden snapshot for the deterministic outputs that exist today.
Done when the rules fail on a planted secret and pass on `main`.

### P0.9 - Batch 12: ops baseline
Release and rollback runbook, one hourly synthetic call to the hosted MCP and the web API with an
alert on failure (this is roadmap 4 and the uptime check, one job), one real Postgres dump and restore
drill, and Dependabot groups with patch auto-merge.

### P0.10 - Batch 13: the interface
React, TypeScript and Tailwind, built only from `FRONTEND.md`: generate form, architecture preview
with Mermaid and the file tree, reverse and clone result, quota and plan panel with the `402` upgrade
path, trial state, settings and API key, history. EN and TR, WCAG AA, light and dark.
Done when every screen in `FRONTEND.md` exists and the calls match the document.

**Launch gate:** P0.1 to P0.10 are green on `main`, the tag is cut, the monitor runs, and the runbook
is written.

## Phase 1 - after launch, smallest work first

Order chosen so each step reuses what the step before it already built.

### P1.1 - Studio extras on top of the interface
Live chat panel wired to `POST /api/chat`, the one-click MCP setup screen with copyable JSON for
Cursor, Claude Code and OpenCode, and a test that every generated Mermaid diagram parses.
Cheapest of the Phase 1 items, because P0.10 already built the shell.

### P1.2 - Cost estimator
Pure calculation over `ArchState`: providers Railway, Render, Hetzner and AWS, traffic profiles
starter, growth and high, plus savings hints. No service, no storage, no new UI shell. Boundary tests
at zero nodes and at a large architecture.

### P1.3 - Time machine and migration risk
Colour a diagram between two revisions (added, removed, changed) and analyse Prisma schema drift with
a `BREAKING_CHANGE` flag for a dropped non-nullable column or a type change. Reuses the existing diff
path; check first whether that path already covers the comparison.

### P1.4 - Task orchestrator
`architect_complete_task` and `architect_list_tasks` over MCP, task status per revision with the agent
name and a note, a board that updates without a refresh, and a completion bar. Contains a concurrency
test: two agents completing two tasks at the same time must not lose data.

### P1.5 - Repository health score
A deterministic 0 to 100 score from `repoToState`: cycles, single points of failure, missing cache,
exposed services, missing ADRs. Each weak point produces a fix task file. A public page for free
users. Tests with one bad fixture below 50 and one good fixture above 85.

### P1.6 - One-click GitHub repository, Docker and Terraform
Uses the OAuth token from P0.4. Generates a production-shaped `docker-compose.yml` and a minimal
Terraform set from `ArchState`, creates a private repository, and lands the first commit. Tests with a
mock GitHub API, `docker compose config --quiet`, `terraform fmt -check`, and a check that the token
never appears in an error message.

### P1.7 - Log diagnosis and white-label PDF
`POST /api/diagnose`: paste an error, a slow query or a deadlock log; get a root cause, an ADR and a
fix task pack, replayable through the eval recorder. The PDF proposal takes a brand name, a logo and
a colour. Tests: a valid `%PDF` header, Turkish characters intact, the diagram inside the page, and a
size above 50 KB.
Watch the size rule here: the PDF library is the first real dependency candidate in a year.

## Tracking

| Batch | Phase | Status |
| --- | --- | --- |
| P0.1 4.6 one-line install and FRONTEND.md | 0 | doing |
| P0.2 5a documentation depth | 0 | todo |
| P0.3 5b release 2.5.0 | 0 | todo |
| P0.4 3.5 paid path against stubs | 0 | blocked on the owner |
| P0.5 8 quotas over HTTP and CLI | 0 | todo |
| P0.6 9 quotas over MCP | 0 | todo |
| P0.7 10 hosted MCP, keys, credits | 0 | todo |
| P0.8 11 secret gate and contract tests | 0 | todo |
| P0.9 12 ops baseline | 0 | todo |
| P0.10 13 the interface | 0 | todo |
| P1.1 studio extras | 1 | todo |
| P1.2 cost estimator | 1 | todo |
| P1.3 time machine and migration risk | 1 | todo |
| P1.4 task orchestrator | 1 | todo |
| P1.5 health score | 1 | todo |
| P1.6 GitHub, Docker, Terraform | 1 | todo |
| P1.7 log diagnosis and PDF | 1 | todo |

## Steps from the owner

Waiting for more steps. Each one is added here with a scope, a done criterion and its place in the
order above.

<!-- new steps go below this line -->
