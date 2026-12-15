# Local vs hosted

The same binary runs in two shapes. Both compile architectures with one pipeline;
they differ in who is allowed to call it, where state lives and who pays.

| | Local / self-host | Hosted |
|---|---|---|
| Cost | free, Apache-2.0 | free tier, then paid plans |
| Identity | none — every request is the one local user on the `pro` plan | OAuth 2.1 with PKCE through GitHub, or an `arch_live_*` API key |
| Tenancy | single user; SQLite file per deployment | one Postgres row set per `user_id`; every query goes through `TenantedStore.forUser`, and Postgres row level security (as `architect_app` through `APP_DATABASE_URL`) refuses a row with the wrong `user_id` |
| Project history | SQLite at `ARCHITECT_DB` (or memory without it) | Postgres behind `DATABASE_URL`, migrated with `pnpm db:migrate` or the container boot step |
| Package downloads | ZIP written to a local path (`out/agent-package.zip`) | uploaded to R2/S3 under `packages/<userId>/<sha256>.zip` and returned as a presigned URL (`S3_PRESIGN_TTL_SECONDS`, default 24 h) |
| Quotas | enforced from local `usage_events` against the plan table below | same table, read per user from Postgres |
| Billing | none | Polar checkout + webhook; `POLAR_WEBHOOK_SECRET` registers the route, `POLAR_ACCESS_TOKEN` turns on metering |
| Support | GitHub issues and discussions | same channels; billing questions go to the plan's support address |
| Configuration | defaults are safe; nothing required | `NODE_ENV=production` refuses to boot without the variables in [`deployment.md`](../operations/deployment.md) |

Setting `OAUTH_ISSUER_URL` is the switch: without it `resolve()` returns the local
user, with it the server demands `Authorization: Bearer` and challenges with
`WWW-Authenticate` on `401` (`packages/app/src/auth.ts`).

## Plans and quotas

Quotas are **hard stops, not metered overage**: when the monthly allowance is
spent the call fails with `402 payment_required` and an `upgrade` hint, and no
extra usage is billed. The period is the UTC calendar month
(`periodStart` in `packages/billing/src/entitlements.ts`).

| Plan | Price | Generate / month | Chat / month | Reverse job / month | Sandbox verify / month | Seats |
|---|---|---|---|---|---|---|
| free | $0 | 50 | 25 | 5 | 5 | 1 |
| pro | $19/mo · $190/yr | 2,000 | 1,000 | 200 | 200 | 2 |
| team | $39/mo · $390/yr | 15,000 | 8,000 | 1,500 | 1,500 | 5, +$7 per seat |
| startup | from $349/mo, by conversation | 70,000 | 35,000 | 7,000 | 7,000 | 10 included |
| business | $9 per seat/mo, minimum 10 | 150,000 | 75,000 | 15,000 | 15,000 | per seat, $7 from 50 |

- **These are the built-in defaults** in `DEFAULT_QUOTAS`; an operator overrides any
  cell with `ARCHITECT_QUOTA_<PLAN>_<ACTION>`, e.g. `ARCHITECT_QUOTA_FREE_GENERATE=5`.
- `architect_preview` and `architect_validate` are not in the action map: they are
  unlimited on every plan.
- A `0` allowance is a plan boundary (`plan_required`), not an exhausted quota
  (`quota_exhausted`); both return `402` with `upgrade`.
- The 14-day `pro` trial is implemented here: `POST /api/trial` sets
  `users.trial_ends_at`, no card involved. One trial per account and per email
  address; when it ends the plan drops to `free` on the next read and the data
  (projects, revisions, usage) stays. `GET /api/me` reports
  `{ user, trial, quotas }`.
- Prices and per-seat charging are Polar product settings
  (`POLAR_PRODUCT_PRO`, `POLAR_PRODUCT_TEAM`, `POLAR_CHECKOUT_URL`); this
  repository maps a product to a plan and enforces the quota table, it does not
  hold prices or count seats. `startup` is sold by conversation and `business`
  per seat, so neither has a self-serve product id.
- Annual billing is two months free ($190 instead of $228, $390 instead of $468);
  cancelling keeps access until the end of the period (`cancelAtPeriodEnd`).
- The full table, the override names and the `402` body: [`../reference/quotas.md`](../reference/quotas.md).

## What the numbers mean in practice

`generate` is one `/api/generate` call or one `architect_generate` tool call —
including a demo run. `chat` is one `/api/chat` call; it shares the counter with
any MCP surface that exposes chat. `reverse` is one `/api/reverse` job (the
synchronous call and the queued variant both count once). Only a successful call writes a `usage_events`
row; a failed call still holds its reservation until the 30-second count cache
expires, so the gate can be briefly stricter than the ledger but never looser.

See also: [`../reference/mcp.md`](../reference/mcp.md) for the `payment_required`
result shape, and [`../operations/deployment.md`](../operations/deployment.md) for
the required hosted variables.
