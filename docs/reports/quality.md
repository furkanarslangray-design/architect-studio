# Kod ve belge kalite raporu

- Kapsam: **tam depo**.
- Üretim tarihi: 2026-12-17.
- Kesin hata: **0** · Uyarı: **63** · Bilgi: **19**.

Kontroller: kırık iç bağlantılar (`check:links`), Mermaid çizimi (`mermaid.parse`), TR/EN çiftleri, ⟨DOLDUR⟩ ve yürürlük tarihi, TODO/FIXME, kullanılmayan dosya/export, testsiz public fonksiyon, çakışan sabitler, yutulan istisna, kopyala-yapıştır bloğu, erişilebilirlik.

## Kesin hatalar

Yok.

## Uyarılar

| Dosya | Satır | Bulgu |
|---|---|---|
| `AGENTS.md` | 65 | Yarım kalmış işareti: \| `quality.yml` \| `typecheck` + kalite kontrolleri (link, Mermaid, TR/EN, placeholder, TODO, erişilebilirlik); main/sche |
| `packages/app/src/canvas-page.ts` | 691 | Hata yutuluyor: boş `catch` bloğu. |
| `packages/app/src/config.ts` | 59 | Testte geçmeyen public fonksiyon: `isProduction`. |
| `packages/app/src/config.ts` | 72 | Testte geçmeyen public fonksiyon: `requiredEnv`. |
| `packages/app/src/config.ts` | 86 | Testte geçmeyen public fonksiyon: `productionConfigMessage`. |
| `packages/app/src/config.ts` | 96 | Testte geçmeyen public fonksiyon: `assertProductionReady`. |
| `packages/app/src/config.ts` | 106 | Testte geçmeyen public fonksiyon: `assertNoEphemeralFallback`. |
| `packages/app/src/contract.ts` | 37 | Kullanılmayan export: `ERROR_CODES`. |
| `packages/app/src/contract.ts` | 136 | Kullanılmayan export: `creditsSchema`. |
| `packages/app/src/jobs.ts` | 112 | Hata yutuluyor: boş `catch` bloğu. |
| `packages/app/src/llm.ts` | 65 | Kullanılmayan export: `extractJson`. |
| `packages/app/src/observability.ts` | 328 | Hata yutuluyor: boş `catch` bloğu. |
| `packages/app/src/observability.ts` | 350 | Hata yutuluyor: boş `catch` bloğu. |
| `packages/app/src/observability.ts` | 377 | Hata yutuluyor: boş `catch` bloğu. |
| `packages/app/src/observability.ts` | 390 | Hata yutuluyor: boş `catch` bloğu. |
| `packages/app/src/store.ts` | 459 | Hata yutuluyor: boş `catch` bloğu. |
| `packages/billing/src/credits.ts` | 19 | Testte geçmeyen public fonksiyon: `creditOperationForAction`. |
| `packages/billing/src/credits.ts` | 23 | Testte geçmeyen public fonksiyon: `creditCostFor`. |
| `packages/billing/src/device.ts` | 26 | Testte geçmeyen public fonksiyon: `deviceSalt`. |
| `packages/billing/src/entitlements.ts` | 195 | Testte geçmeyen public fonksiyon: `gateMessage`. |
| `packages/billing/src/meter.ts` | 67 | Hata yutuluyor: boş `catch` bloğu. |
| `packages/billing/src/meter.ts` | 140 | Testte geçmeyen public fonksiyon: `createPolarIngest`. |
| `packages/billing/src/meter.ts` | 156 | Testte geçmeyen public fonksiyon: `meterFromEnv`. |
| `packages/core/src/ids.ts` | 3 | Testte geçmeyen public fonksiyon: `slugify`. |
| `packages/core/src/ids.ts` | 27 | Testte geçmeyen public fonksiyon: `padNumber`. |
| `packages/core/src/ids.ts` | 31 | Kullanılmayan export: `uniqueIds`. |
| `packages/core/src/ids.ts` | 31 | Testte geçmeyen public fonksiyon: `uniqueIds`. |
| `packages/core/src/metrics.ts` | 11 | Testte geçmeyen public fonksiyon: `lteMetric`. |
| `packages/core/src/metrics.ts` | 20 | Testte geçmeyen public fonksiyon: `gteMetric`. |
| `packages/core/src/metrics.ts` | 29 | Testte geçmeyen public fonksiyon: `eqMetric`. |
| `packages/core/src/metrics.ts` | 38 | Testte geçmeyen public fonksiyon: `percentile`. |
| `packages/core/src/metrics.ts` | 45 | Kullanılmayan export: `average`. |
| `packages/core/src/metrics.ts` | 45 | Testte geçmeyen public fonksiyon: `average`. |
| `packages/core/src/prompt.ts` | 67 | Testte geçmeyen public fonksiyon: `collectSensitiveEnvValues`. |
| `packages/core/src/prompt.ts` | 81 | Testte geçmeyen public fonksiyon: `redactSensitiveText`. |
| `packages/core/src/sandbox.ts` | 55 | Kullanılmayan export: `containerSandboxFlags`. |
| `packages/core/src/sandbox.ts` | 55 | Testte geçmeyen public fonksiyon: `containerSandboxFlags`. |
| `packages/core/src/schema.ts` | 106 | Testte geçmeyen public fonksiyon: `parseArchStateReply`. |
| `packages/core/src/state-schema.ts` | 27 | Testte geçmeyen public fonksiyon: `isStateVersion`. |
| `packages/core/src/task-packet.ts` | 66 | Testte geçmeyen public fonksiyon: `resolveTaskOptions`. |
| `packages/core/src/tokenizer.ts` | 18 | Testte geçmeyen public fonksiyon: `estimateTokens`. |
| `packages/core/src/tokenizer.ts` | 38 | Testte geçmeyen public fonksiyon: `describeTokens`. |
| `packages/db/src/credit-store.ts` | 64 | Testte geçmeyen public fonksiyon: `assertCreditAmount`. |
| `packages/db/src/credit-store.ts` | 70 | Testte geçmeyen public fonksiyon: `assertCreditOperation`. |
| `packages/db/src/password.ts` | 74 | Testte geçmeyen public fonksiyon: `isAcceptablePassword`. |
| `packages/db/src/types.ts` | 25 | Testte geçmeyen public fonksiyon: `isPlan`. |
| `packages/db/src/types.ts` | 58 | Kopyala-yapıştır olabilecek 10 satırlık blok: ilk görüldüğü yer packages/app/src/store.ts:41. |
| `packages/generators/src/prisma.ts` | 161 | Kullanılmayan export: `prismaModelsForDatabase`. |
| `packages/generators/src/prisma.ts` | 161 | Testte geçmeyen public fonksiyon: `prismaModelsForDatabase`. |
| `packages/mcp/src/tools.ts` | 68 | Aynı tanımın önünde art arda iki JSDoc bloğu var; ilki başka bir fonksiyonu anlatıyor olabilir. |
| `packages/nx-plugin/src/generators/package/generator.ts` | 1 | Hiçbir dosya bu modülü içe aktarmıyor (kullanılmayan dosya olabilir). |
| `packages/nx-plugin/src/index.ts` | 13 | Kullanılmayan export: `WORKSPACE_PLUGIN`. |
| `packages/packager/src/opencode-agents.ts` | 3 | Testte geçmeyen public fonksiyon: `renderOpenCodeAgent`. |
| `packages/reverse/src/cache.ts` | 193 | Hata yutuluyor: boş `catch` bloğu. |
| `packages/reverse/src/clone.ts` | 283 | Hata yutuluyor: boş `catch` bloğu. |
| `packages/reverse/src/clone.ts` | 390 | Hata yutuluyor: boş `catch` bloğu. |
| `packages/reverse/src/index.ts` | 411 | Kullanılmayan export: `repoToStateWithModel`. |
| `packages/reverse/src/index.ts` | 954 | Hata yutuluyor: boş `catch` bloğu. |
| `packages/reverse/src/rea.ts` | 128 | Testte geçmeyen public fonksiyon: `findBinary`. |
| `packages/sandbox/src/index.ts` | 35 | Kopyala-yapıştır olabilecek 10 satırlık blok: ilk görüldüğü yer packages/core/src/sandbox.ts:20. |
| `packages/sandbox/src/index.ts` | 327 | Hata yutuluyor: boş `catch` bloğu. |
| `packages/sandbox/src/index.ts` | 687 | Kullanılmayan export: `describePath`. |
| `packages/validators/src/self-heal.ts` | 1 | Hiçbir dosya bu modülü içe aktarmıyor (kullanılmayan dosya olabilir). |

## Bilgi

| Dosya | Satır | Not |
|---|---|---|
| `archive/legal/archive/README.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/archive/README.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/dpa.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/dpa.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/explicit-consent.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/explicit-consent.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/pre-contract-information.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 8 satır (3, 18, 19, 20, 21, 22, …). |
| `archive/legal/pre-contract-information.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 8 satır (3, 18, 19, 20, 21, 22, …). |
| `archive/legal/privacy-notice.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 11 satır (3, 27, 28, 29, 32, 33, …). |
| `archive/legal/privacy-notice.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 11 satır (3, 23, 24, 25, 28, 29, …). |
| `archive/legal/README.md` | 1 | Hukuk metinleri arşivde (`archive/legal`); şu an yayında değil, hukuk metinleri ürün oturunca yeniden yazılacak. |
| `archive/legal/sub-processors.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 7 satır (3, 13, 15, 16, 17, 18, …). |
| `archive/legal/sub-processors.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 7 satır (3, 13, 15, 16, 17, 18, …). |
| `archive/legal/terms-of-service.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 6 satır (3, 18, 19, 20, 21, 34). |
| `archive/legal/terms-of-service.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 6 satır (3, 18, 19, 20, 21, 34). |
| `archive/legal/third-party-licenses.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/third-party-licenses.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/withdrawal-form.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/withdrawal-form.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
