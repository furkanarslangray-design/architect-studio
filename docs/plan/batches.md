# Batch plan and queue

The v2 plan is in [`batchV2/README.md`](batchV2/README.md).

Status of the delivery batches, newest first. Each batch ships as one commit to `main` only when
typecheck, the tests, `docs:build` and `check:links` are green. No force-push, no dismissed findings.

## Rules that always hold

- Feature freeze for launch: no new capability. Fixes, security, consistency and onboarding only.
- No new library unless it is required; any added library stays under 15 MB.
- Minimum CPU and network: run only the affected Nx targets, no extra installs.
- Code scanning findings are fixed in code, never dismissed or silenced.

## Done

| Batch | Scope | Commit |
| --- | --- | --- |
| 3.7 | Release minify, multi-stage image, HWID trial | `8b11ab8` |
| 3.8 | CodeQL hardening, text helpers, scrypt API keys, HKDF salt | `5b4b948`, `9e7593f` |
| 4 | `reverse` clone onto an existing project (B1 Task 7) | `ca4c7f7` |
| 4.5 | The 15 advanced CodeQL findings closed with real fixes, 0 open | `af1cd49`, `9d99e57`, `f6a54ed` |
| - | Semgrep OSS next to CodeQL, 31 findings fixed | `39a7cb3` |
| - | Dependabot cross-spawn, minimatch/esbuild, CodeQL action bump | `07e66d0`, `1dec520`, `c32e328` |

## Next, in this order

1. **Batch 4.6 - `npx` one-line install and `FRONTEND.md`**
   CLI `bin`/`files`/`engines` and shebang, `scripts/check-npx.mjs` plus `pnpm check:npx`, README
   quickstart (EN/TR), and `FRONTEND.md`: stack and tokens, component inventory, screens, the real
   API handshakes per screen, WCAG AA, responsive, motion, and the scope note that the interface
   itself comes later.
2. **Batch 5a - documentation depth**: Mermaid diagrams, ADRs, scenarios, handbook.
3. **Batch 5b - release 2.5.0**: version bump, CHANGELOG, tag and release.
4. **Batch 3.5 - commercial path E2E**: Polar and GitHub OAuth against stubs (real secrets stay with
   the owner).
5. **Batch 8 - quota limits over HTTP API and CLI**: the `402` body, reset date, plan change, the
   N-1/N/N+1 boundary and concurrent requests.
6. **Batch 9 - quota limits over MCP**: trial and HWID rules, rate and concurrency limits, and a
   test that the code and the documentation table agree.
7. **UI batch (always last)**: the React and Tailwind interface built from `FRONTEND.md`.

## Deferred

- C1 Task 8, `ARCHITECT_REMOTE_MODE`.
- D2/D4, real Polar and GitHub OAuth against the live services.
- Social preview PNG (1280x640), uploaded by hand in the repository settings.

## Suggested additions before launch

- A release runbook: version, image tag, rollback, who does what.
- An external uptime check against `/health` with an alert.
- One real backup and restore drill for Postgres and S3.
- Dependabot groups plus auto-merge for patch releases.
- Push protection on the repository, so a secret cannot be pushed.
- Terms of service and privacy pages for the commercial launch.
