# Documentation

Architect Studio turns an idea, an `ArchState` or an existing repository into a
verified agent package. The root [`README.md`](../README.md) is the tour; this
tree is the reference shelf. Pick the shelf you need:

This tree is also published as a static site with a sidebar and search:
<https://furkanarslangray-design.github.io/architect-studio/>. Run
`pnpm docs:build` to render it into `site/`, or `pnpm docs:serve` to preview it on
`http://127.0.0.1:4173/`. The builder needs no extra dependency and rewrites
links, so the Markdown here stays the single source.

## Install from npm

[![npm version](https://img.shields.io/npm/v/archstudio)](https://www.npmjs.com/package/archstudio)

**{{version}} is published on npm** as [`archstudio`](https://www.npmjs.com/package/archstudio).
The version in this note comes from the root `package.json` when the docs site is built.

```bash
npx archstudio --idea "Postgres, Redis events, React storefront" --demo --extract out/package
```

Or install the CLI once and run `archstudio` directly:

```bash
npm i -g archstudio
archstudio --idea "Postgres, Redis events, React storefront" --demo --extract out/package
```

| Folder | Read it when you want to… |
|---|---|
| [`showcase.md`](showcase.md) | see the live product, screenshots and three runnable examples |
| [`getting-started/`](getting-started/README.md) | install the checkout, produce a first package, connect a first MCP client |
| [`getting-started/local-vs-hosted.md`](getting-started/local-vs-hosted.md) | compare the free local/self-host shape with the hosted, paid one — identity, tenancy, storage, quotas and prices |
| [`guides/`](guides/README.md) | what the project solves, then follow a task end to end: idea → package, repo → state, chat edits, sandbox verification |
| [`guides/launch-checklist.md`](guides/launch-checklist.md) | check what is done and what still blocks the launch |
| [`adr/`](adr/README.md) | architecture decision records: logger, credits, legal archive, npx package and CI routines |
| [`reference/`](reference/README.md) | look up an HTTP endpoint, an MCP tool, the `ArchState` contract or an environment variable |
| [`architecture.md`](architecture.md) | see how the components fit, how a request flows and how multi-tenant data is scoped |
| [`operations/`](operations/README.md) | deploy, migrate, back up and check a hosted instance |
| [`operations/runbook.md`](operations/runbook.md) | check health, boot failures, migrations and rollback during an incident |
| [`operations/ci-cd.md`](operations/ci-cd.md) | see which workflow runs when, with which permissions, and where to look when a run is red |
| [`operations/testing.md`](operations/testing.md) | run the Postgres and object-storage integration suites, locally or in CI |
| [`security/`](security/README.md) | read the threat model and the secret-handling rules |
| [`clients/`](clients/README.md) | wire the MCP server into Claude Code, Claude Desktop, Cursor or VS Code |
| [`mcp-directories.md`](mcp-directories.md) | submit the MCP server to official registry, Glama, awesome-mcp-servers, mcpservers.org, Docker MCP, Smithery and Cursor |
| [`plan/`](plan/README.md) | read the plan: batches, progress log, roadmap, mission playbooks, handover summary and known issues |

Repository-level files stay at the root: [`CHANGELOG.md`](../CHANGELOG.md),
[`CONTRIBUTING.md`](../CONTRIBUTING.md), [`SECURITY.md`](../SECURITY.md),
[`SUPPORT.md`](../SUPPORT.md) and
[`CODE_OF_CONDUCT.md`](../CODE_OF_CONDUCT.md).

Historical design notes live under [`superpowers/`](superpowers/) (the original
agent-package design spec and the usable-MVP plan). They are kept as written and
are not maintained; treat the code and the reference pages as current.

`pnpm check:links` verifies every relative Markdown link and in-page anchor in
this repository, so a moved page that leaves a stale link fails the check.
