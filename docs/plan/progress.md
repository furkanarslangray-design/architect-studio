# Progress log

What shipped, in order. Commits are on `main`.

## 2026-12-05

- Read the repository end to end and wrote the first progress report.
- Added the 26-task commercial roadmap (now [`release-checklist.md`](release-checklist.md) in this folder).

## 2026-12-06

- A1, A2 and A3 landed: entitlement gate, usage meter, MCP boundary.
- CI hardened, `release.yml` added, v2.4.0 tagged and the image published (`fa31091` showcase turn).
- `main` protected: no force-push, no delete, linear history, `verify` and `docker` required.
- Batches 1, 1.5, 1.6, 1.7 and 2 done: approved quotas, card-less trial, tighter MCP boundary
  (`63ecd9e` and earlier).

## 2026-12-07

- Batch 3 done (`63ecd9e`): approvals, quotas and MCP hardening.
- 13 CodeQL findings requested as real fixes, plus a repository-specific CodeQL setup.
- Batch 3.7 (`8b11ab8`) left docker red; the machine went to sleep.

## 2026-12-08

- Batches 3.7 and 3.8 finished in one turn (`5b4b948`, `9e7593f`); `main` green, 0 open CodeQL alerts.
- The default CodeQL setup was turned off through the API so the advanced workflow can upload SARIF.
- Dependabot merged: `#19` (`3ca3b67`), `#18` (`07e66d0`); audit findings closed with `1dec520`.
- The advanced CodeQL scan opened 15 findings (#16-#30). All closed with real code fixes in Batch 4.5
  (`af1cd49`, `9d99e57`, `f6a54ed`); `state=open` is 0 and nothing was dismissed.
- Batch 4 done (`ca4c7f7`): clone a generated architecture onto an existing project, 39 tests.
- The machine went to sleep at about 22:00, so Batch 4.6 stayed queued.

## 2026-12-09

- Hourly `main` CI watch: green all day, no new commits until the evening.
- Semgrep OSS added next to CodeQL (`39a7cb3`): every pull request and push, plus a weekly run.
  The first scan found 31 issues; all fixed, none dismissed. Actions pinned to commit SHAs,
  dynamic `RegExp` removed in three places, prototype pollution blocked in the JSON pointer lookup,
  Dependabot cooldown and pnpm release-age and trust rules.
- `c32e328`: `github/codeql-action/init` bump.
- Batch 4.6 started twice and was cut short both times by the computer losing its connection.
  Remaining: two smoke-test errors, `FRONTEND.md`, one commit.

## 2026-12-14

- v2.6.0 shipped: canvas (`/canvas`), hosted MCP API keys, tenant isolation (S2), paid path
  behind `BILLING_ENABLED`, legal texts moved to `archive/legal/`, and the plan tables updated.
- A full test run passed 634 tests (625 passed, 9 skipped); tags and release workflow published
  the 2.6.0 image.

## 2026-12-17

- Logger/pino work (`requestId`, `x-request-id`, redaction, flush), npx `archstudio` package,
  CI routines (CodeQL, Semgrep, Consistency, Quality), five ADRs and documentation updates landed.
- S3 prompt-injection hardening (`c1b77ef`): `<untrusted_repo_content>` wrapper, secret
  redaction and Zod validation of model replies.
- S4 sandbox/scan limits (`f77aaab`): fixed container flags (512 MB, 0.5 CPU, 64 PID, no
  network, read-only root, 64 MB tmpfs), bounded repo scanner (5,000 files, 1 MB, depth 12, no
  symlinks), 30 s timeout, killed jobs charged to quota.
- Error observability (`d48ae71`): `captureError` with logger-rule redaction, zero-dependency
  Sentry envelope transport when `SENTRY_DSN` is set, HTTP/reverse/mail/process bindings and
  deduplication.
- CodeQL follow-up: removed the polynomial regex in model JSON extraction and stopped writing
  model replies to the reverse cache; docs/READMEs updated for v2.7.0.

## Open questions

- Several old worktree branches (`wip/toplu`, `wip/p010-canvas-ui`, `wip/p04-paid-path`,
  `wip/p07-credits`, `s2/tenant-isolation-backup`, `archive`, dependabot branches, and the
  remote `freebuff/frontend-temizleme-...`) have unique commits and were not deleted; decide
  whether to keep or drop them.
- PR #28 (privacy notice personal-data removal) is still open and untouched.
- Who owns the npm package name, 2FA, the Polar secrets (if the hobby project ever turns the
  payment path on) and the social preview upload.
