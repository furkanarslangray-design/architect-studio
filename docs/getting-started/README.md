# Getting started

Three steps: install the checkout, generate one package, connect one MCP client.
Everything below runs offline; demo mode needs no API key.

## 1. Install

### Run it from npm (no checkout)

[![npm version](https://img.shields.io/npm/v/archstudio)](https://www.npmjs.com/package/archstudio)

**{{version}} is published on npm** as [`archstudio`](https://www.npmjs.com/package/archstudio)
(the version is filled from the root `package.json` at docs build time).

```bash
npx archstudio --idea "Postgres, Redis events, React storefront" --demo --extract out/package
npm i -g archstudio   # optional: install the CLI once
```

### Work on the checkout

Node **24.22.1** and pnpm **12.21.0** are pinned (`.nvmrc`, `devEngines.runtime`, `packageManager`).

```bash
git clone https://github.com/furkanarslangray-design/architect-studio.git
cd architect-studio
pnpm install
pnpm exec node -v        # v24.22.1
```

npm works for an existing checkout with `npm run --force <script>`; the why and
the full command table are in the
[README installation section](../../README.md#requirements-and-installation).

## 2. First package

```bash
pnpm generate -- --idea "Postgres, Redis events, React storefront" --demo --extract out/package
```

That writes `out/agent-package.zip` and unpacks it into `out/package/`:
`ARCHITECTURE.md`, `TASKS.md` + `tasks/T-*.md`, `openapi.yaml`, `asyncapi.yaml`,
`prisma/schema.prisma`, `diagram.mmd`, `metrics.json`, `MANIFEST.md`, ADRs and
`.opencode/agents/*.md`. No key, no network.

To preview without writing a ZIP:

```bash
pnpm generate -- --json examples/architecture.json --preview
```

## 3. First MCP connection

```bash
pnpm mcp      # starts the stdio server; stdout is JSON-RPC only
```

Point a client at the same command — `node --import tsx
/path/to/architect-studio/packages/mcp/src/index.ts` — or let the repo wire it:

```bash
pnpm architect init .              # .cursor/mcp.json, .mcp.json, opencode.json, AGENTS.md
pnpm architect init . --client cursor
```

Per-client pages, with the exact config files:
[`../clients/`](../clients/README.md). Tool inputs and the
`payment_required` contract: [`../reference/mcp.md`](../reference/mcp.md).

## Run the integration services

The two Postgres and object-storage suites need real services: run
`./scripts/dev-services.sh` (rootless podman), export the six lines it prints
(`TEST_DATABASE_URL` and `TEST_S3_*`), then `pnpm db:migrate && pnpm test`.
Without the services those two suites show `skipped: no service`; with
`CI=true` they fail instead. Stop the containers with `--down`.

## Where next

| You want to… | Go to |
|---|---|
| understand the pipeline and every flag | [README](../../README.md) |
| follow a real task end to end | [`../guides/`](../guides/README.md) |
| look up an endpoint or variable | [`../reference/`](../reference/README.md) |
| run it in production | [`../operations/`](../operations/README.md) |
| compare the free local shape with the hosted, paid one | [`local-vs-hosted.md`](local-vs-hosted.md) |
