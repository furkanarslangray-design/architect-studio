# Operations

Running Architect Studio as a service: configuration, schema changes, backups
and the checks that tell you it is healthy.

| Page | Covers |
|---|---|
| [`deployment.md`](deployment.md) | required production variables, the boot guard, ephemeral opt-in |
| [`ci-cd.md`](ci-cd.md) | which workflow runs when, its permissions, and what to check on a red run |
| [`testing.md`](testing.md) | running the Postgres and object-storage integration suites locally |
| [`integration-evidence.md`](integration-evidence.md) | what those suites proved against real services, and the defects they found |
| this page | migrations, backup and restore, health checks, upgrades |

See [`runbook.md`](runbook.md) for deploy, secrets, migration/rollback, the `reverse_jobs` queue, backups, a11y/axe and incident triage.

## Deploy

The image runs the API and the MCP HTTP transport:

```bash
docker build -t architect-studio .
docker run --rm -p 3000:3000 -v "$PWD:/workspace" architect-studio
```

The image runs the minified `dist/server.cjs` bundle with production
dependencies only — no TypeScript sources, no devDependencies, no source maps.
It sets `HOST=0.0.0.0` and `REVERSE_ROOTS=/workspace`; `/api/reverse` can only
read the mounted workspace. Production needs the variables in
[`deployment.md`](deployment.md) — without them the process refuses to start
under `NODE_ENV=production` instead of silently keeping state in memory.

Release images are published on a `v*` tag as
`ghcr.io/furkanarslangray-design/architect-studio:<version>`,
`:sha-<commit>` and `:latest`. Pin a version or a commit tag in production.

## Migrations

- **Postgres (hosted):** the Drizzle schema lives in `packages/db`. Generate SQL
  with `pnpm db:generate` and apply it with `pnpm db:migrate`, or let the container
  entrypoint's `predeploy` step apply it at boot. Migrations never run inside a request
  handler.
- **SQLite (local):** the store tracks `PRAGMA user_version` and applies its
  ordered migrations on open
  (`packages/app/src/store.ts`). An unopenable path falls back to memory — which
  production refuses without the ephemeral opt-in.

Run migrations before rolling the new version out, never after.

## Backup and restore

| Store | What it holds | Back up with |
|---|---|---|
| Postgres (`DATABASE_URL`) | users, plans, API keys, OAuth tokens, projects, revisions, usage, webhook ledger | `pg_dump` on the normal schedule; restore with `pg_restore` |
| SQLite (`ARCHITECT_DB`) | projects, revisions, package records | stop the server (or use SQLite's online backup) and copy the `.db` file plus its `-wal`/`-shm` siblings |
| Object storage (`S3_BUCKET`) | generated ZIPs under `packages/{userId}/{sha256}.zip` | the bucket's own versioning/lifecycle rules |

Downloads are content-addressed and presigned, so a restored bucket keeps
working URLs as long as the keys and endpoint are unchanged. Usage rows are the
quota source of truth; losing them under-counts a tenant until the next month.

## Health and upgrades

```bash
curl -s http://127.0.0.1:3000/api/health    # {"ok":true,"version":"2.10.0"}
curl -s http://127.0.0.1:3000/api/version   # tokenizer + languages
```

The Dockerfile healthcheck polls `/api/health`. A version bump is visible in the
same response, so a rollout can be verified without logs. Upgrade by replacing
the image tag, applying migrations, and watching `/api/version` flip.

- **Rollback:** re-run the previous image tag. Schema changes are additive in
  2.10.0; a rollback across a destructive migration needs the database backup.
- **Logs:** diagnostics go to stderr; the MCP stdio server keeps stdout for
  JSON-RPC only.
- **Secrets:** never bake them into an image; inject them through the platform's
  secret store ([`../security/secrets.md`](../security/secrets.md)).
