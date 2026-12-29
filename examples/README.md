# Examples

Sample inputs the tests and the CLI already use. Every command below runs
offline; `demo` and `--preview` need no API key.

## Architecture states

| File | What it produces |
|---|---|
| [`architecture.json`](architecture.json) | A full sample `ArchState` used throughout the README and CLI examples |
| [`corpus/single-node.json`](corpus/single-node.json) | The smallest valid state: one service node, no edges or entities |
| [`corpus/wide-54.json`](corpus/wide-54.json) | A 54-node architecture: task slicing, waves and the stress profile |
| [`corpus/entities.json`](corpus/entities.json) | Entities with fields, primary/unique flags and relations |
| [`corpus/entities-unowned.json`](corpus/entities-unowned.json) | Entities without an owning service, for the Prisma fallback |
| [`corpus/no-entities.json`](corpus/no-entities.json) | A state with no entities, exercising the generic `Item` model |
| [`corpus/edge-protocols.json`](corpus/edge-protocols.json) | Every supported edge protocol in one graph |
| [`corpus/decision-heavy.json`](corpus/decision-heavy.json) | Many ADR decisions, for document and ADR generation |
| [`corpus/legacy-versionless.json`](corpus/legacy-versionless.json) | A versionless state that `parseStateReport` migrates (with warnings) |
| [`corpus/multilingual-tr.json`](corpus/multilingual-tr.json) | Turkish titles and content |
| [`corpus/multilingual-ja.json`](corpus/multilingual-ja.json) | Japanese titles and content |
| [`corpus/multilingual-zh.json`](corpus/multilingual-zh.json) | Chinese titles and content |

```bash
pnpm generate -- --json examples/architecture.json --preview
pnpm generate -- --json examples/corpus/wide-54.json --out out/wide-54.zip --extract out/wide-54
```

Every state produces the same package shape: an `ArchState` becomes contracts
(`openapi.yaml`, `asyncapi.yaml`, `prisma/schema.prisma`), documents
(`ARCHITECTURE.md`, `WHITEPAPER.md`, ADRs, `diagram.mmd`), a task index with one
packet per task, `metrics.json` and `MANIFEST.md`. `examples/architecture.json`
produces 23 files; the package tree is shown in the README's terminal and demo
images.

`corpus/*.json` doubles as the packager golden set:
`packages/packager/tests/corpus.test.ts` packages each one reproducibly and
compares file lists, every SHA-256 and the numeric metrics against
`packages/packager/tests/__snapshots__/corpus.json`. Refresh it intentionally
with `UPDATE_CORPUS=1 pnpm nx run packager:test`.

## Eval cases

| File | What it produces |
|---|---|
| [`evals/event-driven-orders.json`](evals/event-driven-orders.json) | One replay case (idea + expectations) for the eval harness |
| [`evals/subscription-billing.json`](evals/subscription-billing.json) | A second replay case with its own node/entity/decision floors |
| [`evals/recordings/`](evals/recordings/) | Committed model recordings the default `pnpm eval` run replays (no API key) |

```bash
pnpm eval                 # replay examples/evals/recordings/*.json
pnpm eval --dir examples/evals
pnpm eval --record        # BYOK: call the model and rewrite the recordings
```

Each case declares `id`, `idea` and expectations (`minNodes`, `minEntities`,
`minDecisions`); a missing recording is a hard error, never a skipped case. The
harness is described in [README → Eval harness](../README.md#eval-harness).

## Runnable examples

| Example | What it runs | Needs |
|---|---|---|
| [`cli/run.sh`](cli/run.sh) | CLI preview from `architecture.json` | nothing (offline, no key) |
| [`http-api/run.mjs`](http-api/run.mjs) | `/api/health` + `POST /api/preview` | `pnpm dev` on `BASE_URL` |
| [`mcp/run.mjs`](mcp/run.mjs) | MCP `initialize` + `tools/list` over stdio | nothing (offline) |

```bash
bash examples/cli/run.sh
pnpm dev & node examples/http-api/run.mjs
node examples/mcp/run.mjs
```
