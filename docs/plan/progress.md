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

## Open questions

- Keep or drop the unfinished "Frontend Temizleme" line of work (the real Postgres test for
  `createPostgresBillingStore`).
- Who owns the npm package name, 2FA, the Polar secrets and the social preview upload.
