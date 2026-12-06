# Secret management

Nothing in this repository reads a secret from a file it owns. Secrets arrive as
environment variables (or, for BYOK, in the request body) and are never written
to disk, logged or packaged.

## Secrets and where they live

| Secret | Lives in | Used for |
|---|---|---|
| `POLAR_ACCESS_TOKEN` | environment / platform secret store | usage metering |
| `POLAR_WEBHOOK_SECRET` | environment | verifying inbound webhooks |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | environment | OAuth login |
| `API_KEY_PEPPER` | environment | extra entropy in API-key hashing |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | environment | object storage |
| `DATABASE_URL` | environment | Postgres (contains a password) |
| `TAVILY_API_KEY`, `BRAVE_API_KEY` | environment (optional) | web search |
| BYOK `apiKey` | request body only | one LLM call |

## Rules

1. **Never commit a secret.** `.env` is ignored; `.env.example` documents names
   with no values. Presigned URLs are bearer credentials — do not paste them into
   issues or logs.
2. **Never log a secret.** API keys are stored as SHA-256 hashes and compared
   with `crypto.timingSafeEqual`; error messages may name a prefix, never the
   token. The MCP tools return masked failures.
3. **Never put a secret in a package.** BYOK keys stay in the request; generated
   artifacts contain no key material, and sandbox children inherit only `PATH`,
   `LANG`, `HOME` and `TMPDIR`.
4. **Rotate by replacing the environment value**, not by editing code. API keys
   can be revoked through `DELETE /api/keys/{id}`; OAuth tokens are hashed and
   revoked rows are rejected.
5. **Scope the blast radius.** Use a dedicated Postgres role for the app, a
   bucket-scoped S3/R2 token, and a Polar token with no more rights than metering
   needs.

## If a secret leaks

Revoke it first, then rotate: API keys via the endpoint or the database, OAuth
client secrets in the GitHub app settings, Polar tokens in the Polar dashboard,
S3 keys in the provider console. Check `usage_events` and `billing_events` for
unexpected activity, and rotate `API_KEY_PEPPER` only with a planned migration —
changing it invalidates every stored key hash.

Report a vulnerability in the code itself through the process in
[`../../SECURITY.md`](../../SECURITY.md), not in a public issue.
