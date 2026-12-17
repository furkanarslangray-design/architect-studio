# What Architect Studio solves

Architect Studio is an **architecture compiler**. It turns an idea, an
`ArchState` JSON or an existing repository into a grounded, verified agent
package that a coding agent can build from.

## Who it is for

- Developers and small teams who want to move from a sentence to a structured
  plan without hand-writing every architecture artifact.
- Teams adopting coding agents that need a small, explicit contract: component
  boundaries, entities, decisions, API/event/data schemas and task packets
  instead of an open-ended chat transcript.
- Maintainers of an existing repository who need to reverse-engineer its
  current shape, compare it with a saved state and keep the documentation
  honest as the code changes.

## The problem it solves

Coding agents are good at writing code inside a clear boundary and weak at
inventing the boundary itself. A prompt alone produces prose that is large,
inconsistent and hard to verify: the database schema, API contract, task list
and diagram can disagree, and every new session has to guess the same
decisions again.

Architect Studio makes the boundary explicit and reproducible:

- One canonical contract, `ArchState`, holds nodes, edges, entities, fields and
  decisions.
- Every interface (CLI, HTTP API, MCP tools and the bundled canvas) runs the
  same pipeline and produces byte-identical packages for the same input.
- The package carries a stable `sha256`, metrics, validation results and
  self-contained task packets with token budgets.
- A repository can be read into the same contract, and the saved state can be
  checked against the repository later (`doctor` / drift reports).

## Flow: idea → architecture → verified agent package

```text
idea | ArchState | repository
        ↓
  ideaToState / parseState / repoToState
        ↓
  ArchState (nodes, edges, entities, decisions)
        ↓
  buildPackage
   ├─ architecture document, ADRs
   ├─ OpenAPI / AsyncAPI / Prisma / Mermaid contracts
   ├─ TASKS.md + tasks/T-*.md task packets
   ├─ OpenCode agent files
   ├─ validation + self-heal, metrics and MANIFEST
   └─ deterministic streamed ZIP
        ↓
  optional sandbox verification
```

The LLM, when enabled, is BYOK and only helps produce or edit the state. It is
not needed in demo mode and its key is never stored by the process. The
generators, validators, packager and metrics are deterministic.

## How it differs from other tools

- **Not a diagram or whiteboard tool.** The output is a build-ready package of
  contracts, task packets and a manifest, not a drawing that has to be
  translated by hand.
- **Not a general code generator.** It does not write the application source;
  it gives coding agents the architecture, constraints and acceptance criteria
  to write it.
- **Not a prompt library.** Decisions live in a schema and in generated files
  that can be validated, versioned and compared across runs.
- **Not tied to one interface.** The same pipeline is a CLI, an HTTP API, four
  MCP tools and a local canvas page; the workspace and the hosted path share
  it.
- **Local-first.** With no vendor keys set, it stays on loopback with in-memory
  storage and makes no external calls.

## Limits and what it does not do

- **It does not prove that generated code works.** Validation checks the
  package's structural contracts, links and metrics; it does not compile or
  test the target application.
- **Acceptance criteria are generated, not executed.** Task packets describe
  criteria; a human or a coding agent still implements and runs them.
- **The LLM is optional and caller-supplied.** Demo mode is deterministic and
  offline; BYOK output quality depends on the selected model and prompt.
- **The sandbox verifies the package, not the product.** It isolates the
  commands it runs with the available driver (`bwrap`, `podman`, `docker`,
  `firejail`, `systemd-run` or `temp-dir`); it is not a general runtime
  security boundary.
- **The hosted layer is optional.** Accounts, sessions, OAuth 2.1, API keys,
  Postgres tenancy, object storage and Polar billing are available when
  configured; without them the app runs locally with quotas and projects in
  memory or SQLite.
- **Legal texts are archived, not published.** They live under `archive/legal/`
  and will be rewritten once the product settles.
- **Some features are intentionally narrow.** Web search falls back to keyless
  DuckDuckGo in `auto` mode, `rea` binary analysis is optional, and there is no
  clustering or multi-process server coordination beyond one database.

For the current interfaces and limits, start from
[`../reference/README.md`](../reference/README.md), [`../architecture.md`](../architecture.md)
and the [README](../../README.md).
