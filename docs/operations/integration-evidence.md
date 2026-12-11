# Integration evidence

What the real-service checks produced on 2026-12-07 (Linux, podman rootless,
Node 24.22.1). Reproduce it with [`testing.md`](testing.md).

## Services

| Service | Image / build | Port |
|---|---|---|
| PostgreSQL | `docker.io/library/postgres:17-alpine` | `55432:5432` |
| S3 | `docker.io/versity/versitygw:latest` (`--port :7070 posix /data`) | `59000:7070` |

MinIO was tried first and could not be used on this host: `quay.io/minio/minio`,
`docker.io/minio/minio`, `ghcr.io/minio/minio` and `bitnami/minio` all refuse the
pull (`unauthorized` / `manifest unknown`), `dl.min.io/server/...` answers `410
Gone`, and the remaining `dl.min.io/aistor/...` binary reports `No valid license
found, running in offline mode. All S3 operations are denied.` VersityGW is a
real S3 HTTP server with SigV4 verification and the same presign semantics, so
the suites ran against it instead. Every claim below was observed there, not on
MinIO.

## Schema

```
$ DATABASE_URL=postgres://…@127.0.0.1:55432/architect pnpm db:migrate
Migration set applied.                                   # exit 0
$ … pnpm db:migrate
Migration set applied.                                   # exit 0, idempotent
```

The second run only reports Drizzle's `__drizzle_migrations` bookkeeping; no
statement is replayed.

## Suites on the real services

```
TEST_DATABASE_URL=… pnpm exec vitest run \
  packages/db/tests packages/billing/tests packages/app/tests/server-postgres.test.ts
Test Files  10 passed (10)   Tests  46 passed (46)

TEST_DATABASE_URL=… TEST_S3_* … pnpm exec vitest run \
  packages/app/tests/quota-postgres.test.ts packages/app/tests/tenancy-isolation.test.ts
Test Files  2 passed (2)     Tests  7 passed (7)
```

The isolation suite (5 tests, all passing):

1. `keeps A's project and revisions out of B's HTTP view` — B gets `403` with
   `code: "forbidden"` and a body that does not contain the project name.
2. `does not let B list or revoke A's api keys` — B's key list does not contain
   A's prefix, `DELETE` on A's key id answers `404`, and A's key still works.
3. `writes each generated package under its own tenant prefix` — two MCP
   `architect_generate` calls produce `packages/<userA>/<sha256>.zip` and
   `packages/<userB>/<sha256>.zip`; B's URL never mentions A's id.
4. `serves A's package only through A's presigned URL` — signed GET `200` with a
   `PK` body; the same key unsigned `403`; with `X-Amz-Expires=1` after 1.5 s
   `403`.
5. `refuses a guessed key from another tenant straight from the bucket` — an
   unsigned `packages/<userA>/<64 zeros>.zip` answers `403`.

The quota suite (2 tests) drives 12 parallel `authorize()` calls against the
Postgres ledger. With the gate fixed, a limit of 3 admits exactly 3 and a limit
of 2 exactly 2, and a freshly constructed gate reads the same count back from
`usage_events` and refuses the next call.

The test is a regression test, not a tautology: with the previous `authorize`
restored (count the ledger, then reserve — no serialization), the same run
admitted **12 of 12** with a limit of 3.

## Two defects the real services exposed

- **Quota race** (`packages/billing/src/gate.ts`): concurrent `authorize` calls
  for one account all read the memo before any reservation, so a burst spent one
  slot per request. The read-count-reserve window is now serialized per
  `userId:action`; a memo hit still returns without waiting.
- **Hosted upload never worked** (`packages/cloud/src/index.ts`): SigV4 signs a
  streamed body in fixed-size chunks and only the last chunk may be shorter than
  8 KiB, but JSZip emits whatever deflate produces. A real S3 rejected every
  `architect_generate` upload with `InvalidChunkSizeError`, which the in-memory
  and mocked stores never surfaced. The client now sets
  `requestStreamBufferSize: 64 * 1024`, so the SDK buffers request chunks without
  holding the whole archive.
