# Contributing

Thanks for improving Architect Studio. This repository is a pnpm workspace on Nx 24, and all
packages are TypeScript. Please keep changes small, typed and covered by the existing suites.

## Setup

Node **24.22.1** and pnpm 12.21.0 are required; both are pinned in `.nvmrc` and
`package.json` (`devEngines.runtime`, `packageManager`). The `rea-agents` launcher needs
`^22.23.4 || ^24.22.1 || >=26.12.1`.

```bash
nvm use            # or: fnm use
pnpm install       # also fetches the pinned runtime from devEngines.runtime
pnpm exec node -v  # v24.22.1, even if the system node is older
```

## Checks

Run these before opening a pull request. Every command must exit `0`.

```bash
pnpm typecheck     # nx run-many -t typecheck (13 projects)
pnpm lint          # oxlint packages scripts
pnpm test          # nx run-many -t test
pnpm check:links   # relative Markdown links and anchors
```

For documentation or workflow changes, also run the repo checks:

```bash
node scripts/check-toolchain.mjs
node scripts/consistency-check.mjs --scope full
node scripts/quality-check.mjs --scope changed
```

The last two write reports under `docs/reports/`; do not commit those generated reports.
The full `pnpm exec vitest run` skips the Postgres and S3 suites locally without
`TEST_DATABASE_URL` / `TEST_S3_*`; CI runs them against real services.

To scope a run to one package while iterating:

```bash
pnpm nx run app:typecheck
pnpm nx run app:test
pnpm nx run app:test --skip-nx-cache
```

Nx caches task results; add `--skip-nx-cache` when you suspect a stale pass.

## API changes

The HTTP surface has two machine-readable views that must stay in sync with the router:

- `packages/app/src/contract.ts` — `ENDPOINTS` and Zod response schemas. A contract test
  calls every endpoint on a loopback server, and `contract-drift.test.ts` fails when a
  route in `server.ts` is neither in the contract nor documented as an exemption.
- `packages/app/src/api-docs.ts` — the route table for `/api/docs` and
  `docs/reference/openapi.yaml`. `packages/app/tests/api-docs.test.ts` checks that every
  `ENDPOINTS` entry is in the table and that the committed YAML matches the current
  version. After changing a route or the version, regenerate it with:

```bash
pnpm exec tsx -e "import { readFileSync, writeFileSync } from 'node:fs'; import { stringify } from 'yaml'; import { buildOpenApiDocument } from './packages/app/src/api-docs.ts'; const version = JSON.parse(readFileSync('package.json','utf8')).version; writeFileSync('docs/reference/openapi.yaml', stringify(buildOpenApiDocument(version)));"
```

## Adding a package

Use the local generator instead of copying a package by hand:

```bash
pnpm nx g @architect-studio/workspace-plugin:package order-flow \
  --description="Order flow orchestration"

# Preview without writing anything
pnpm nx g @architect-studio/workspace-plugin:package order-flow --dry-run
```

It creates `packages/<name>/project.json`, `tsconfig.json`, `src/index.ts` and
`tests/<name>.test.ts` with the repo's conventions. Names must be kebab-case and must not
already exist. Declare real cross-package dependencies in the new `project.json` under
`implicitDependencies`, because packages import each other by relative path and Nx cannot infer
those edges.

## Conventions

- Public HTTP behaviour is a contract: update `packages/app/src/contract.ts`,
  `packages/app/src/api-docs.ts`, the OpenAPI YAML and their tests together with the
  router, and keep the MCP tool schemas in `packages/mcp/src/security.ts` aligned.
- Keep generated documents and error strings localized through `packages/core/src/i18n`.
- Do not send API keys to disk, logs or generated packages.
- Keep `README.md`, `README.tr.md` and `docs/plan/project-summary.md` in sync when
  user-visible behaviour or test counts change. README test counts come from a real
  `pnpm exec vitest run`.
- Keep documentation modular: new long-form pages belong in `docs/`, with a link from the
  folder's `README.md` index, and `pnpm check:links` must stay green after a move.
- New files and routes go into the "Ne nerede" map in `AGENTS.md` in the same change.

## Good first issues

Issues labelled [`good first issue`](https://github.com/furkanarslangray-design/architect-studio/labels/good%20first%20issue)
are small, self-contained and do not need product decisions. Typical starters:

- add a missing translation or fix a wording in `packages/core/src/i18n/ui.ts` or
  `packages/core/src/i18n/locales/*.ts`;
- add a test for a CLI flag (`pnpm architect doctor` / `projects`) or a local error path;
- improve a reference page under `docs/reference/` and keep `pnpm check:links` green;
- add an example `ArchState` under `examples/` and cover it in a test.

Use `.github/ISSUE_TEMPLATE/feature_request.md` or open an issue first when the change is
not covered by an existing one.

## Pull requests

Fill in `.github/pull_request_template.md`, keep the history readable (conventional commit
subjects such as `feat(app): …`, `fix(ci): …`, `docs: …`) and describe the verification you
ran. Never commit secrets, `.env`, `.architect/cache/` or `.nx/` output.
