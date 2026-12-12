# Testing

Two layers, both passing before anything merges:

| Layer | Command | Needs a service? |
|---|---|---|
| unit + offline suites | `pnpm test` (or `pnpm nx affected -t test`) | no |
| Postgres and object-storage integration suites | same command with the variables below | yes |

The integration suites are part of `pnpm test`. Locally, without the variables
they skip with `skipped: no service` and name what to export, so one run without
containers still covers the rest. With `CI=true` they fail instead, because a
skipped isolation or quota test in CI would hide the failure it exists to catch.
`scripts/dev-services.sh` starts both services and prints the exports.

## Start the services

Postgres 17 and any S3-compatible server will do. Both commands are `podman`;
`docker` works the same way.

```bash
podman run --rm -d --name architect-pg \
  -p 55432:5432 \
  -e POSTGRES_USER=architect -e POSTGRES_PASSWORD=architect -e POSTGRES_DB=architect \
  postgres:17-alpine

mkdir -p /tmp/architect-s3
podman run --rm -d --name architect-s3 \
  -p 59000:7070 -v /tmp/architect-s3:/data:Z \
  -e ROOT_ACCESS_KEY=architect -e ROOT_SECRET_ACCESS_KEY=architect123 \
  versity/versitygw:latest --port :7070 posix /data
```

The reference S3 server in this repository's checks is
[VersityGW](https://github.com/versity/versitygw): it verifies SigV4, enforces
presigned expiry and answers `403` to an unsigned or guessed object key, which
is exactly what the isolation suite asserts. MinIO, R2 and other S3
implementations are expected to behave the same way; MinIO is not the default
because its community images are not pullable everywhere and the AIStor binary
runs in offline mode without a license.

The isolation suite creates `S3_BUCKET` if it is missing, so no manual bucket
step is needed.

## Apply the schema, then run the suites

```bash
export DATABASE_URL="postgres://architect:architect@127.0.0.1:55432/architect"
pnpm db:migrate           # idempotent: re-running it is a no-op
pnpm db:app-role          # creates architect_app (NOSUPERUSER, NOBYPASSRLS)

export TEST_DATABASE_URL="$DATABASE_URL"
export TEST_S3_ENDPOINT="http://127.0.0.1:59000"
export TEST_S3_BUCKET="architect-packages"
export TEST_S3_ACCESS_KEY_ID="architect"
export TEST_S3_SECRET_ACCESS_KEY="architect123"
export TEST_S3_REGION="us-east-1"

pnpm test
```

| Variable | Used by |
|---|---|
| `TEST_DATABASE_URL` | every Postgres suite: auth, billing, tenant, server, quota, isolation; the RLS suite derives the `architect_app` URL from it |
| `TEST_S3_ENDPOINT`, `TEST_S3_BUCKET`, `TEST_S3_ACCESS_KEY_ID`, `TEST_S3_SECRET_ACCESS_KEY`, `TEST_S3_REGION` | `packages/app/tests/tenancy-isolation.test.ts` |

To run the server by hand against the real role, export the app URL after the
role exists. Do **not** export it for `pnpm test`: the suites that build a server
without a database expect the memory store, and an exported URL switches them to
Postgres (the same reason `DATABASE_URL` stays out of the test shell).

```bash
export APP_DATABASE_URL="postgres://architect_app:architect@127.0.0.1:55432/architect"
```

The storage variables use the `TEST_` prefix because the bare `S3_*` names are
read by `createServer`: exporting them would switch every server in the run to
real object storage and break the suites that assert the local ZIP path. CI sets
the same `TEST_S3_*` names.

`TEST_DATABASE_URL` must point at a database `pnpm db:migrate` has already
prepared. The older suites (`packages/db/tests`) fall back to a throwaway
PostgreSQL started from bundled binaries when it is unset; the app suites skip
locally and fail under `CI=true` without it.

## What the integration suites prove

| Suite | Invariant |
|---|---|
| `packages/app/tests/quota-postgres.test.ts` | twelve parallel `authorize()` calls against a real ledger admit exactly the plan's allowance, and the count a fresh gate reads back matches the rows written |
| `packages/app/tests/tenancy-isolation.test.ts` | with two accounts on one server: B gets `403 forbidden` for A's project and revisions (an id nobody owns is `404`), cannot list or revoke A's keys, every generated package lands under its own `packages/<userId>/<sha256>.zip` prefix, A's presigned URL downloads and the same key unsigned, expired or guessed answers `403` |
| `packages/db/tests/tenant-rls.test.ts` | as `architect_app`: no tenant setting returns no row, a query without `WHERE` sees one tenant, and the role cannot `SET ROLE` or bypass RLS |
| `packages/db/tests` | the Postgres stores (auth, billing, tenant isolation, migrations) on a real server |
| `packages/app/tests/server-postgres.test.ts` | project history survives a restart when `DATABASE_URL` is set |

## CI

The `verify` job in `.github/workflows/ci.yml` starts Postgres as a service and
the S3 gateway in a step, applies migrations, and exports the same variables for
`pnpm test`. Nothing in the job is optional: a failed container start fails the
run before the tests, and `CI=true` turns a missing variable into a red suite.

## Troubleshooting

- `relation "users" does not exist` — `pnpm db:migrate` has not run against that
  database.
- `403` from the S3 endpoint on a signed URL — the credentials in `S3_*` do not
  match the server's root credentials, or the clock drifted.
- `TEST_DATABASE_URL is not set` — locally the suite prints `skipped: no
  service`; under `CI=true` it fails. Export it (and the `TEST_S3_*` variables
  for the isolation suite), or run `scripts/dev-services.sh`.
- `APP_DATABASE_URL is required when DATABASE_URL is set` — run
  `pnpm db:app-role` once and export the role URL; the server refuses to use the
  owner connection for requests.
- `ECONNREFUSED` on `127.0.0.1:55432` or `:59000` — the containers are stopped;
  restart them with the commands above.
