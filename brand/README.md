# White-label brand

`brand/brand.json` is the single source for the white-label build: name, logo
mark and colours, domain, support e-mail and legal attribution. The schema is
[`brand.schema.json`](schema.json).

```bash
node scripts/brand.mjs            # validate + regenerate brand/generated and packages/app/src/brand.ts
node scripts/brand.mjs --check    # CI: fail when generated files are out of sync
node scripts/brand-leak.mjs       # fail if legacy names remain outside LICENSE/NOTICE
```

Generated files:

- `packages/app/src/brand.ts` — runtime constants used by site assets (title, manifest, favicon, public origin) and docs.
- `brand/generated/logo.svg` and `brand/generated/favicon.svg` — from the mark and colours.
- `brand/generated/brand.css` — colour custom properties.

`legal.license` must stay `Apache-2.0`; keep the root `LICENSE` and `NOTICE` in
every deployment. Managed install steps are in
[`deploy/whitelabel/`](../deploy/whitelabel/README.md).
