# White-label install (English)

One-time setup for a single customer on one host. You need Docker, a domain and
an S3-compatible bucket. Keep `LICENSE` and `NOTICE` from the repository root.

1. **Brand.** Edit `brand/brand.json` (name, page title, logo mark, colours, domain,
   support e-mail, e-mail sender name and docs title). Run `node scripts/brand.mjs`
   and `node scripts/brand-leak.mjs` to prove no old names remain in pages, mail
   templates, the docs builder or the built site. Rebuild/publish your image from
   that commit and re-publish the docs site; keep `legal.license` as `Apache-2.0`.
2. **Configure.** Copy `deploy/whitelabel/.env.example` to `.env`, set strong
   `POSTGRES_PASSWORD`/`SESSION_SECRET`, OAuth/GitHub keys, S3 settings,
   `LLM_ALLOWED_HOSTS`, `PUBLIC_ORIGIN` and `MAIL_FROM` (sender address; a bare address
   gets the brand's `mailFromName` as display name, or write `Name <address>`).
3. **Start.** `docker compose -f deploy/whitelabel/docker-compose.yml --env-file deploy/whitelabel/.env up -d`.
   The app runs `predeploy.mjs` (migrations as owner role), then serves on
   `127.0.0.1:3000`. Put a TLS reverse proxy in front and forward to that port;
   keep `TRUST_PROXY=1` and `TRUST_PROXY_HOPS=1`.
4. **Domain.** Point DNS to the host, issue TLS, then check
   `curl https://your-domain.example/api/health` and `/canvas`.
5. **Backup.** Nightly `pg_dump` of the Postgres volume plus bucket versioning or
   `aws s3 sync`; test a restore every quarter (`docs/operations/deployment.md`).
6. **Update.** Pull the new image tag, `docker compose up -d`; migrations are
   additive. Roll back by returning to the previous tag; keep a DB backup first.
   Re-run `node scripts/brand.mjs --check` after any brand change.

See [`../../docs/operations/runbook.md`](../../docs/operations/runbook.md) for
health checks and incident steps. Operations: one-time install plus optional
monthly maintenance ([offer template](../../docs/business/whitelabel-teklif.md)).
