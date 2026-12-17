# Guides

Task-shaped walkthroughs. Each one names the command, what it produces and the
reference page that has the details, so nothing here duplicates the README.

- [Launch checklist](launch-checklist.md): what is done and what still blocks
launch, from deploy to UI and legal.
- [What Architect Studio solves](what-it-solves.md): who it is for, the problem,
the flow from idea to verified agent package, differences and limits.

## Idea → package

```bash
pnpm generate -- --idea "multi-tenant invoicing API with Stripe webhooks" --demo
```

The demo producer turns the sentence into an `ArchState` deterministically; BYOK
switches to your model. The package and its task packets are built from the state
alone. Flags, the six pipeline stages and the generated file list:
[README → Pipeline](../../README.md#pipeline) and
[README → CLI](../../README.md#cli).

## State → package

```bash
pnpm generate -- --json examples/architecture.json --out out/package.zip --extract out/package
```

An existing `ArchState` is validated and migrated first; warnings appear in
`stateWarnings` (JSON), `X-State-Warnings` (ZIP) or on stderr (CLI). The contract
is in [`../reference/state-versioning.md`](../reference/state-versioning.md).

## Repository → state

```bash
pnpm generate -- --reverse ../my-project --sandbox auto --out out/reverse.zip
```

`repoToState` reads manifests, Prisma, Compose, ADRs and component files, and the
optional `--use-rea` bridge adds binary findings. Paths are bounded by
`REVERSE_ROOTS` once the server leaves loopback. Details and the cache/SSE
behaviour: [README → Reverse engineering](../../README.md#reverse-engineering-rea).

## Editing an architecture conversationally

```bash
curl -s http://127.0.0.1:3000/api/chat \
  -H 'content-type: application/json' \
  -d '{"state": {...}, "message": "add Redis cache", "demo": true}'
```

The deterministic engine applies the intent and reports a change list; BYOK mode
lets the model try first and falls back. Field insertion only triggers on an
explicit field phrase or a typed identifier.

## Verifying a package in a sandbox

```bash
pnpm generate -- --json examples/architecture.json --sandbox auto
```

Drivers run in an isolated working directory with `PATH`, `LANG`, `HOME` and
`TMPDIR` only. `GET /api/sandboxes` lists what is installed. Driver matrix and
fallback order: [README → Sandbox drivers](../../README.md#sandbox-drivers).

## Reopening a project later

```bash
pnpm architect projects list
pnpm architect projects save <projectId> state.json --message "add billing"
pnpm architect projects restore <projectId> <revisionId>
```

SQLite by default (`ARCHITECT_DB`), Postgres when `DATABASE_URL` is set; hosted
history is scoped per account. See
[README → Projects and revisions](../../README.md#projects-and-revisions-sqlite).

## Keeping a repo honest

```bash
pnpm architect init . --client cursor
pnpm architect doctor . --write
pnpm architect doctor . --fail-on-drift    # exit 1 on drift, 2 on a missing state
```

`doctor` compares the saved state with today's repository and reports
`added|removed|updated` for nodes, edges, entities, fields and decisions.

## Language

Every generator and error string follows one of the eight catalogs
(`tr`, `en`, `de`, `es`, `fr`, `pt`, `ja`, `zh`); set it with `--locale`, the
body `locale` field or `Accept-Language`.
