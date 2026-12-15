# Plans and quotas

The five plans, their monthly allowances and how a refusal is reported. The numbers come from
`DEFAULT_QUOTAS` in `packages/billing/src/entitlements.ts`; a test reads this table and fails if the
two disagree, so only one of them can change alone.

| Plan | Generate | Chat | Reverse | Sandbox | Price |
| --- | --- | --- | --- | --- | --- |
| `free` | 50 | 25 | 5 | 5 | $0 |
| `pro` | 2,000 | 1,000 | 200 | 200 | $19/month, or $190/year |
| `team` | 15,000 | 8,000 | 1,500 | 1,500 | $39/month, or $390/year |
| `startup` | 70,000 | 35,000 | 7,000 | 7,000 | from $349/month, sold by conversation |
| `business` | 150,000 | 75,000 | 15,000 | 15,000 | $9 per seat/month, minimum 10 seats |

- The period is the UTC calendar month (`periodStart`), and `resetAt` in a refusal is the first
  instant of the next month.
- `architect_preview` and `architect_validate` are not metered: they are unlimited on every plan.
- Sandbox is ten percent of generate, rounded down.
- A `0` allowance is a plan boundary (`plan_required`), not a spent quota (`quota_exhausted`). No
  plan is at zero today; the rule is what keeps `plan_required` and `quota_exhausted` apart.
- An operator overrides one cell with `ARCHITECT_QUOTA_<PLAN>_<ACTION>`, for example
  `ARCHITECT_QUOTA_FREE_GENERATE=5`. A malformed value keeps the default instead of granting zero.
- `GET /api/me` returns `quotas` for the caller's plan, so the interface and the API read the same
  numbers. `upgradeFor` walks the plan order: `free → pro → team → startup → business`, and
  `business` is the top, so it upgrades to itself.
- When the monthly quota is used up, `generate`, `chat` and `reverse` spend credits if the
  account has any; when credits are also gone the refusal reason is `credits_exhausted`.
  Balance and costs: [`credits.md`](credits.md).
- A plan string that is not one of the five (`byok`, `managed`) is refused with an
  `UnknownPlanError` that names the value and the known plans. It is never read as `free`.
- `402 payment_required` carries `plan`, `upgrade`, `action`, `limit`, `used`, `resetsAt` and, when
  `POLAR_CHECKOUT_URL` is set, `checkoutUrl` and `upgradeUrl`. `reason` is `quota_exhausted`
  (sandbox boundary), `credits_exhausted` (quota and credits both used up) or `plan_required`.

The `402` body shape is documented with its MCP twin in [`mcp.md`](mcp.md); the interface contract
is in [`../../FRONTEND.md`](../../FRONTEND.md).
