# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
semantic versioning. The `## [x.y.z]` section for a tag's version is the body
the release workflow publishes for that tag, so it must stay self-contained.

## [2.4.0] - 2026-12-06

Multi-tenant, hosted release: the same server and MCP tools now run as a
remote service with accounts, durable history, object storage and billing,
while an unconfigured checkout keeps the local behaviour of 2.3.0.

### Added

- **Multi-tenant Postgres store** beside the SQLite fallback: `users`,
  `projects`, `revisions`, `packages`, `api_keys`, `oauth_clients`,
  `oauth_tokens`, `billing_events` and `usage_events`, with a `TenantedStore`
  facade that scopes every query by `user_id`.
- **OAuth 2.1 and personal API keys**: PKCE-only authorization code flow with
  GitHub as the identity provider, dynamic client registration, rotating
  refresh tokens, and `arch_live_*` API keys stored as SHA-256 hashes only.
- **Streamable HTTP MCP transport** at `POST /mcp`, tenant-scoped, stateless by
  default and byte-compatible with the stdio server; `MCP_STATEFUL=1` enables
  sessions.
- **Cloud object storage** (S3, Cloudflare R2 and MinIO) with content-addressed
  keys, upload dedupe and 24-hour presigned downloads; the in-memory adapter
  stays for tests.
- **Polar webhooks**: signed subscription events update the cached plan exactly
  once, with `billing_events` as the replay ledger.
- **Entitlement gate and usage meter**: one `authorize()` decision on both
  surfaces (HTTP `402 payment_required`, MCP `payment_required` tool result),
  monthly per-plan quotas, and buffered `events.ingest` metering with
  `idempotencyKey = userId:requestId`.
- **Production configuration guard** (`assertProductionConfig`): under
  `NODE_ENV=production` the server refuses to boot with missing required
  variables, naming all of them in one message, and memory-backed auth,
  billing and object stores are unreachable unless
  `ARCHITECT_ALLOW_EPHEMERAL_STATE=1` is set on purpose.
- **Contract↔router drift test**: every `contract.ts` endpoint is called on a
  loopback server, every literal route in `server.ts` must be a contract entry
  or a documented exemption, and exemptions may not shadow real endpoints.
- **Release pipeline**: a `v*` tag builds and publishes `ghcr.io` images
  (`vX.Y.Z`, `sha-<commit>`, `latest`) and creates a GitHub release from this
  changelog. CI now runs on `main` and tags only, cancels superseded runs and
  pins `permissions` and timeouts.

### Fixed

- `GET /api/reverse/jobs` was declared in the HTTP contract but only
  `/api/reverse/jobs/{id}` existed, so contract-following clients received a
  `404`. The job store now lists retained jobs and the endpoint is documented.

### Configuration

New environment variables. All are optional; an unset variable keeps the local
behaviour of 2.3.0, except under `NODE_ENV=production` where the required ones
are enforced at boot (see `docs/deployment.md`).

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres for projects, auth, billing and usage (required in production) |
| `ARCHITECT_MIGRATE` | `1` applies Drizzle migrations at boot |
| `TEST_DATABASE_URL` | Gates the real-Postgres integration tests |
| `OAUTH_ISSUER_URL` | Public origin; enables OAuth and remote auth (required in production) |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | GitHub OAuth app |
| `API_KEY_PEPPER` | Extra secret mixed into API-key hashing |
| `MCP_STATEFUL` | `1` enables sessionful `/mcp` |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET` | Object storage endpoint, region and bucket |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Object storage credentials |
| `S3_PRESIGN_TTL_SECONDS` | Download-link lifetime (default 86400, capped at 7 days) |
| `POLAR_ACCESS_TOKEN` | Enables usage metering |
| `POLAR_WEBHOOK_SECRET` | Enables and verifies `POST /api/webhooks/polar` |
| `POLAR_PRODUCT_PRO`, `POLAR_PRODUCT_TEAM` | Product id → plan mapping |
| `POLAR_CHECKOUT_URL` | Upgrade link carried by `402` responses |
| `ARCHITECT_QUOTA_<PLAN>_<ACTION>` | Overrides the monthly quota table |
| `ARCHITECT_ALLOW_EPHEMERAL_STATE` | `1` explicitly allows memory-backed state in production |

## [2.3.0] - 2026-11-29

MCP-only release: the Studio web UI was removed, the four MCP tools became the
primary interface, and the API/MCP surfaces were separated and documented.
