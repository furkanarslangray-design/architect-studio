# CI/CD pipelines

Ten workflows live in `.github/workflows/`. Each one has a single owner job,
a pinned runtime and a timeout; everything else in the repository is checked by
`pnpm check:links` and `pnpm nx affected` locally.

| Workflow | Runs on | Publishes | Timeout |
|---|---|---|---|
| [`ci.yml`](../../.github/workflows/ci.yml) | every push to `main`, every pull request | nothing | 20 min/job |
| [`release.yml`](../../.github/workflows/release.yml) | a `v*` tag push | `ghcr.io/<owner>/architect-studio` image + GitHub release | 30 min (image), 10 min (rest) |
| [`docs.yml`](../../.github/workflows/docs.yml) | `main` pushes that touch `docs/**`, `scripts/build-docs.mjs` or itself; manual dispatch | GitHub Pages site | 15 min (build), 10 min (deploy) |
| [`consistency.yml`](../../.github/workflows/consistency.yml) | `main` pushes, pull requests, weekly schedule (`23 4 * * 1`), manual dispatch | PR comment + `docs/reports/consistency.md` | 10 min |
| [`quality.yml`](../../.github/workflows/quality.yml) | `main` pushes, pull requests, weekly schedule (`41 4 * * 1`), manual dispatch | PR comment + `docs/reports/quality.md` | 20 min |
| [`codeql.yml`](../../.github/workflows/codeql.yml) | `main` pushes, pull requests, weekly schedule (`17 3 * * 1`) | CodeQL alerts | 20 min |
| [`semgrep.yml`](../../.github/workflows/semgrep.yml) | `main` pushes, pull requests, weekly schedule (`43 4 * * 4`), manual dispatch | nothing (fails the run) | 15 min |
| [`live-e2e.yml`](../../.github/workflows/live-e2e.yml) | daily schedule (`0 6 * * *`), manual dispatch | nothing (uploads the report artifact) | 15 min |
| [`hygiene.yml`](../../.github/workflows/hygiene.yml) | `main` pushes, pull requests, weekly schedule (`29 4 * * 2`), manual dispatch | nothing (fails the run) | 10-25 min/job |
| [`watchtower.yml`](../../.github/workflows/watchtower.yml) | Monday and Thursday schedule (`23 5 * * 1,4`), manual dispatch | one `watchtower` issue (open/update/close) | 15 min |

## Permissions and secrets

| Workflow | `permissions` | Secrets |
|---|---|---|
| `ci.yml` | `contents: read` | none |
| `release.yml` | `contents: write`, `packages: write` | `GITHUB_TOKEN` (built in; used for ghcr login and the release) |
| `docs.yml` | `contents: read`, `pages: write`, `id-token: write` | none (OIDC handles the Pages deployment) |
| `consistency.yml` | `contents: read`, `pull-requests: write` | none (`GITHUB_TOKEN` is built in for the PR comment) |
| `quality.yml` | `contents: read`, `pull-requests: write` | none (`GITHUB_TOKEN` is built in for the PR comment) |
| `codeql.yml` | `security-events: write`, `contents: read` | none |
| `semgrep.yml` | `contents: read` | none (CLI runs without a registry token) |
| `live-e2e.yml` | `contents: read` | `LIVETESTEMAIL`, `LIVETESTPASSWORD` (optional; without them the run is an anonymous smoke) |
| `hygiene.yml` | `contents: read`, `pull-requests: read` | none |
| `watchtower.yml` | `contents: read`, `issues: write`, `security-events: read`, `actions: read` | `GITHUB_TOKEN` (built in) |

No workflow reads a model key, a database URL or a Polar token. Application
secrets belong to the deployed service, never to CI.

## What each job does

**`ci.yml`** — `verify` installs from `pnpm-lock.yaml` with
`--frozen-lockfile`, then runs `pnpm typecheck`, `pnpm test` and
`pnpm check:links` on Node from `.nvmrc`. Before the tests it starts the two
services the integration suites need — PostgreSQL as a job service and a
VersityGW container as a step with its own readiness loop — and applies
`pnpm db:migrate`. Those suites fail rather than skip when a service is missing,
so a failed container start is a red run before any assertion
([`testing.md`](testing.md)). `docker` builds the image without pushing, so a
broken Dockerfile fails before a tag exists. CI does **not** run on
tag pushes: the commit was already verified on `main`, and the tag belongs to
`release.yml`.

**`release.yml`** — order matters:

1. `changelog` extracts the `## [x.y.z]` section from `CHANGELOG.md` and decides
   the tag flavour. A tag without a section fails here, before anything is
   published.
2. `image` builds and pushes `:<tag>`, `:sha-<commit>` and, only for a stable
   `vX.Y.Z`, `:latest`. Pre-release tags such as `v2.5.0-rc.1` never move
   `latest`.
3. `release` creates the GitHub release from the extracted body and marks it
   pre-release when the tag has a suffix. It runs only after the image exists,
   so a failed image build cannot leave a release pointing at nothing.

**`live-e2e.yml`** — installs from the lockfile, installs Playwright Chromium and runs
`scripts/live-e2e.mjs` against `https://architect-studio.onrender.com`. The health
check waits for a Render cold start, and each step retries at most three times with a
growing delay; a failure stays red. The run never writes persistent data: sign-in
opens `/workspace` (GET only) and the canvas smoke uses the anonymous guest canvas.
`live-e2e-report/` with `report.md`, `report.json` and screenshots is uploaded even
when the run fails. See [`runbook.md`](runbook.md) §9.

**`docs.yml`** — installs production dependencies only (the builder needs
`mermaid` to copy its runtime), runs `pnpm docs:build`, uploads `site/` and
deploys it. A newer docs commit cancels the older run instead of deploying over
it.

**`hygiene.yml`** — light checks in separate jobs so one failure never hides
another: `actionlint` (Docker image), OSV lockfile scan (`osv-scanner`),
`knip` (advisory, run through `pnpm dlx` so no dependency enters the lockfile),
`dependency-review-action` on pull requests (fails on high severity), a
Node 22/24 compatibility matrix (`typecheck` + `check:links`) and a coverage
floor (`lines/statements 80`, `functions 85`, `branches 70`, measured baseline
around 88/85/89/75 with `--testTimeout=30000`). One run per ref at a time.

**`watchtower.yml`** — Monday/Thursday bot (`scripts/watchtower.mjs`, plain Node
fetch): wakes the live site and checks `/` and `/canvas`, checks public README
links, runs `check-links`, inspects the last 15 `main` workflow runs and counts
open Dependabot alerts. Problems go to a single `watchtower` issue (created or
updated); a green run comments and closes it. `--dry-run` prints the report
without touching issues.

## Dependency and action version policy

- **Toolchain pins have one source each.** Node comes from `.nvmrc` (mirrored in
  `devEngines.runtime` and bounded by `engines.node`), pnpm from
  `package.json` → `packageManager`, the image base from the Dockerfile `FROM`,
  and every workflow reads `node-version-file: .nvmrc` while letting
  `pnpm/action-setup` take its version from `packageManager`.
  `pnpm check:toolchain` fails when those disagree; CI runs it before typecheck.
- **Dependabot** opens a weekly grouped npm PR for minor and patch updates (max
  five open) and weekly action bumps; npm majors and `@types/node` majors arrive
  as their own PRs, so each one is a decision, not a surprise merge.
- **A bump lands only after a real local run:** `pnpm install` (lockfile in the
  same commit), `pnpm nx affected -t typecheck test`, `pnpm check:links` and
  `pnpm check:toolchain`. A dependency that only typechecks by weakening a test
  or a cast is reverted with the reason recorded.
- **Batches.** When several Dependabot PRs are open, they are not rebased and
  merged one by one (that is one CI run each): the whole set is applied locally,
  verified once and committed as a single change; the PRs are then closed as
  superseded by that commit.
- **Action majors** are applied by editing the `uses:` refs after reading the
  release notes, because the runtime can change under an unchanged workflow.
  v7 of `build-push-action` moves to the Node 24 runtime, needs runner v2.327.1
  or newer and drops `DOCKER_BUILD_NO_SUMMARY`; `checkout` v7 stops checking out
  fork code on `pull_request_target`/`workflow_run` unless
  `allow-unsafe-pr-checkout: true`. Neither affects the jobs here.
- **Tags stay stable-only:** `latest` is pushed for a bare `vX.Y.Z` tag and never
  for a pre-release.

## When a run is red

1. Open the failing job's first error, not the last line — a failed install or a
   missing variable explains everything after it.
2. **`verify`:** reproduce locally with `pnpm install --frozen-lockfile`, then
   `pnpm typecheck`, `pnpm test`, `pnpm check:links`. A docs-only change that
   fails `verify` is almost always a moved file with a stale link.
3. **`docs`:** check `pnpm docs:build` locally. `Get Pages site failed` means
   Pages is not configured for the repository
   (Settings → Pages → Source: GitHub Actions); `configure-pages@v5` cannot
   create the site by itself.
4. **`release`:** a `CHANGELOG.md` section missing for the tag fails
   `changelog` on purpose. Add the section, then delete and re-push the tag —
   never move `latest` by hand.
5. A Docker failure is reproducible with `docker build -t architect-studio:ci .`.
6. **`live-e2e`:** open the `live-e2e-report` artifact and read the failed step and
   screenshot; run `pnpm live:e2e` locally with the same env names to reproduce
   ([`runbook.md`](runbook.md) §9).

## What CI does not cover

- No real Postgres, MinIO or Polar calls; those tests are gated by environment
  variables (`TEST_DATABASE_URL`) and skip locally too.
- No deployment of the API itself: `release.yml` publishes the image, and the
  host that runs it applies its own configuration
  ([`deployment.md`](deployment.md)).
- No security scanning or SBOM; `pnpm audit` is run by hand.
