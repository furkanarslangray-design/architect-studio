# Architecture

Three views of the same system: the components, a single request, and the
multi-tenant data path added in 2.4.0. Feature-level diagrams (reverse
engineering, projects, sandbox drivers, Docker) stay next to their sections in
the [README](../README.md).

All interfaces share one pipeline (`packages/app/src/pipeline.ts`), so the CLI,
the HTTP server and the MCP tools produce byte-identical packages for the same
input.

## Components

```mermaid
flowchart TB
    subgraph Inputs
        I1["Idea (natural language)"]
        I2["ArchState JSON"]
        I3["Existing repository"]
    end

    subgraph Interfaces
        A1["CLI<br/>architect init | doctor | projects | generate"]
        A2["HTTP API<br/>server.ts"]
        A3["MCP stdio<br/>4 tools"]
        A4["MCP over HTTP<br/>POST /mcp"]
    end

    subgraph Core
        C1["ideaToState / chat"]
        C2["repoToState<br/>+ REA bridge"]
        C3["ArchState<br/>contract + migration"]
        C4["buildPackage"]
    end

    subgraph Generation
        G1["generators<br/>OpenAPI · Prisma · AsyncAPI · Mermaid · docs · ADR"]
        G2["task packets<br/>TASKS.md + tasks/*.md"]
        G3["validators<br/>deterministic + self-heal"]
        G4["packager<br/>stream ZIP · metrics · manifest"]
    end

    subgraph Outputs
        O1["agent-package.zip"]
        O2["sandbox verification"]
        O3["project history<br/>SQLite or Postgres"]
    end

    I1 --> C1
    I2 --> C3
    I3 --> C2
    A1 --> C4
    A2 --> C4
    A3 --> C4
    A4 --> C4
    C1 --> C3
    C2 --> C3
    C3 --> C4
    C4 --> G1 --> G3 --> G2 --> G4
    G4 --> O1
    G4 --> O2
    C4 --> O3
```

## Request lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant U as Client (CLI / API / MCP agent)
    participant S as HTTP server
    participant R as Auth + rate limit + body limit
    participant B as Entitlement gate
    participant P as runPipeline
    participant G as generators + validators
    participant K as packager
    participant D as Project / usage store

    U->>S: POST /api/generate { idea | state, demo, locale, projectId? }
    S->>R: bearer token, 256 KB body, per-IP budget
    R-->>S: AuthContext { userId, plan }
    S->>B: authorize(architect_generate)
    B-->>S: allowed (or 402 payment_required)
    S->>P: ideaToState (demo or BYOK) / parseStateReport
    P-->>S: ArchState (+ migration warnings)
    S->>G: generate artifacts, self-heal, slice tasks
    G-->>S: files + metrics + validation
    S->>K: createZipStream (constant memory)
    K-->>S: { sizeBytes, stream, sha256 }
    S->>D: package row, then usage row + meter event
    S-->>U: 200 application/zip + X-Package-SHA256
```

## Multi-tenant data path

Without `DATABASE_URL`, `OAUTH_ISSUER_URL`, `S3_BUCKET` and
`POLAR_ACCESS_TOKEN` the server behaves as the local single-operator tool it was
in 2.3.0. With them, every request resolves an identity, is gated by plan and
touches only that tenant's rows.

```mermaid
flowchart LR
    C["MCP client / HTTP client / CLI"] --> A["auth<br/>OAuth 2.1 or arch_live_ key<br/>→ AuthContext { userId, plan }"]
    A --> G{"entitlement gate<br/>authorize(tool)"}
    G -- denied --> R["402 payment_required<br/>or MCP payment_required result"]
    G -- allowed --> P["pipeline<br/>state → artifacts → ZIP"]
    P --> S["object store<br/>S3 / R2<br/>presigned download URL"]
    P --> D[("Postgres<br/>users · projects · revisions<br/>usage_events · processed_webhooks")]
    P -. "after the response" .-> M["usage meter<br/>buffer 25 / 10s<br/>Polar events.ingest"]
    D --> G
```

- **Identity** comes from `packages/app/src/auth.ts`: an `arch_live_*` API key
  or an OAuth 2.1 access token, resolved to one `AuthContext`. With no issuer
  configured, every request is the local user, as before.
- **Tenant scoping** is the `TenantedStore.forUser(userId)` facade
  (`packages/db`): every query filters on `user_id`, so a route cannot forget
  the filter.
- **Entitlement** is decided locally from `usage_events` (calendar month) and
  the plan on `users`; the vendor is never called in the request path.
- **Storage** is content-addressed per tenant
  (`packages/{userId}/{sha256}.zip`) and served by presigned URLs.
- **Metering** is buffered and sent after the response; a Polar outage cannot
  fail a tool call, and `idempotencyKey = userId:requestId` prevents double
  billing on retries.
- **Production guard:** `assertProductionConfig` refuses to boot when a
  required variable is missing, and memory-backed auth/billing/object stores are
  unreachable unless `ARCHITECT_ALLOW_EPHEMERAL_STATE=1` is set deliberately.
  See [`operations/deployment.md`](operations/deployment.md).

## Packages

| Project | Role |
|---|---|
| `core` | state, diff, i18n, tokenizer, metrics, task packets |
| `generators` | OpenAPI / Prisma / AsyncAPI / Mermaid / document generators |
| `validators` | deterministic validation + self-heal |
| `packager` | stream ZIP, metrics, manifest, OpenCode agents |
| `app` | pipeline, chat, web search, HTTP server, auth, billing wiring, CLI |
| `reverse` | `repoToState` + morluto/rea bridge |
| `sandbox` | multi-sandbox drivers |
| `mcp` | MCP tools + stdio server |
| `db` | Drizzle schema, Postgres tenant store, API keys |
| `billing` | plan mapping, webhook handling, entitlement gate, usage meter |
| `cloud` | S3/R2 object store + presigner |
| `nx-plugin` | local Nx generators |

The full dependency graph is in the [README](../README.md#workspace-layout);
`pnpm nx graph` renders the live one.
