# Third-Party Licenses — Architect Studio

**Version 1.0 · Effective date: ⟨DOLDUR: effective date⟩**

This page states two things: the licence of the repository itself, and the licences of the
runtime dependencies. Every licence was read from `package.json` and from the `license` field of
each installed package; nothing was invented. Last checked: 2026-12-14.

## 1. The repository licence

The Architect Studio source code is published under the **Apache License 2.0** (`LICENSE`). It
allows use, change and distribution on these conditions: keep the licence and the copyright
notice, state the files you changed, and pass on a `NOTICE` file where one exists. It gives an
express patent grant and no trademark right.

## 2. Runtime dependencies

Versions are the installed ones, not the ranges.

| Package | Version | Licence |
|---|---|---|
| `@aws-sdk/client-s3` | 3.1185.0 | Apache-2.0 |
| `@aws-sdk/s3-request-presigner` | 3.1185.0 | Apache-2.0 |
| `@modelcontextprotocol/sdk` | 1.32.2 | MIT |
| `@polar-sh/sdk` | 1.5.0 | MIT |
| `drizzle-orm` | 0.45.4 | Apache-2.0 |
| `gpt-tokenizer` | 4.1.2 | MIT |
| `jszip` | 3.10.2 | MIT or GPL-3.0-or-later (choose one) |
| `mermaid` | 12.4.1 | MIT |
| `postgres` | 4.2.0 | Unlicense |
| `yaml` | 2.9.1 | ISC |
| `zod` | 4.6.7 | MIT |

For a distribution, **MIT** is the choice for `jszip`; choosing GPL-3.0-or-later puts the whole
distribution under that licence.

## 3. Development dependencies

These do not enter the generated package or the published image.

| Package | Version | Licence |
|---|---|---|
| `@types/jsdom` | 30.0.0 | MIT |
| `@types/node` | 26.6.11 | MIT |
| `@vitest/coverage-v8` | 5.1.2 | MIT |
| `drizzle-kit` | 0.31.11 | MIT |
| `embedded-postgres` | 19.0.0-beta.20 | MIT |
| `esbuild` | 0.28.2 | MIT |
| `jsdom` | 31.0.1 | MIT |
| `nx` | 24.1.1 | MIT |
| `oxlint` | 1.96.0 | MIT |
| `tsx` | 4.23.15 | MIT |
| `typescript` | 5.9.3 | Apache-2.0 |
| `vitest` | 5.1.2 | MIT |

## 4. Transitive dependencies

A direct dependency brings many packages of its own. Each one carries its licence and its
licence file under `node_modules/<package>/`. This page does not list them one by one, and it
claims no licence it does not list.

Before a release:

1. Extract the transitive licences from the lockfile and write them into a `NOTICE` file.
2. Keep the Apache-2.0 and MIT notices and add the `Unlicense` and `ISC` texts.
3. Keep the attribution of an adapted source (Common Paper, Automattic legalmattic); see
   [README.md](README.md) and the "Sources and status" section of each text.
4. If GPL-3.0-or-later is chosen, ask a lawyer: the licence of the whole distribution changes.

## 5. Licence of the legal texts

| Text | Licence | Note |
|---|---|---|
| Terms of service (TR + EN) | adaptation; source under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | keep the credit and the licence link |
| Privacy notice (TR + EN) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | the adaptation is shared under the same licence (share-alike) |
| Data processing agreement | adaptation; source under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | keep the credit |
| Pre-contract form, withdrawal form, explicit consent, sub-processor list | written to the law | no adaptation |

## 6. Sources and status

| Item | Value |
|---|---|
| Source | the repository `LICENSE` (Apache-2.0), the root `package.json` and the installed package manifests; credits to [Common Paper](https://commonpaper.com/standards/terms-of-service) and [Automattic legalmattic](https://github.com/Automattic/legalmattic) |
| Last checked | 2026-12-14 |
| Status | **draft — awaiting legal review**. Not legal advice. |
| Companion texts | [README.md](README.md), [terms of service](terms-of-service.en.md) |

*Last updated: 2026-12-14.*
