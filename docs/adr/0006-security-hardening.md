# 0006 — Launch security hardening in the application, not only at the edge

## Context

The hosted instance runs on Render's free plan. That plan has no WAF and no
per-route protection, and the service is a single Docker container in front of
Neon Postgres. The launch review named four gaps: the rate-limit counter lived in
process memory, responses carried no browser security headers, saves had no
explicit size or path limits, and there was no body or timeout ceiling.

A reverse proxy would hide none of these: the container itself has to answer an
oversized body, a slow request or a path escape.

## Decision

Close the four gaps in the HTTP layer of `packages/app`, with no new dependency:

1. **Shared rate limit.** `rate_limit_hits(key, window_start, hits)` in Postgres
   (`0010_rate_limit.sql`), incremented with one
   `INSERT ON CONFLICT DO UPDATE SET hits = hits + 1 RETURNING` per request.
   `TenantedStore.rateLimit(key, limit, windowMs)` owns the fixed one-minute
   window. Without Postgres the in-memory counter stays and the process is a
   single instance by definition.
2. **Headers on every response.** `packages/app/src/http.ts` sets
   `Content-Security-Policy`, `X-Content-Type-Options: nosniff`,
   `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY` and
   `Permissions-Policy`. JSON and error replies get `default-src 'none'`;
   HTML pages get one nonce per request and the inline `<script>` tags are
   rewritten to carry it, so `unsafe-inline` is not needed. HSTS is added only
   when `NODE_ENV=production`.
3. **Save limits in the S4 language.** `packages/app/src/limits.ts` mirrors the
   sandbox numbers (5,000 entries, 1 MiB per entry, 512 MiB memory, 30 s). It
   rejects `../`, absolute paths and drive letters with `400 invalid_name`, and
   answers `413 payload_too_large` / `too_many_files` when a save exceeds the
   budget.
4. **Body and time ceilings.** `MAX_BODY_BYTES` is 256 KiB, `requestTimeout` is
   30 s, `headersTimeout` 15 s and `keepAliveTimeout` 5 s. The expensive routes
   (`/api/chat`, `/api/generate`, `/api/preview`, `/api/reverse`,
   `/api/reverse/jobs`, `/api/sandbox`) use
   `min(RATE_LIMIT_PER_MIN, RATE_LIMIT_EXPENSIVE_PER_MIN)`.

## Consequences

- Two instances now count into one window; the free plan still runs one.
- A page can only run the scripts that carry the request nonce. A new inline
   handler needs the same rewrite path, or the browser blocks it.
- The service accepts no archive, so the zip-slip and zip-bomb surface is the
   reverse path allowlist (`reverse-guard.ts`) plus these save limits.
- WAF-grade filtering (bot rules, geo rules, per-route quotas at the edge) is
   still missing. `docs/guides/launch-checklist.md` states that the protection is
   limited to code-side measures until the Render plan is upgraded.

## Status

Accepted (2026-12-22, v2.8.1).
