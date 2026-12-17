# Açık konular — 2026-11-29 (v2.4.0)

> **Tarihsel belge.** Bu sayfa 2026-11-29 tarihinde v2.4.0 için yazıldı; o günden sonraki
> sürümlerde kapanan maddeleri ve eski sayıları taşır. Güncel durum için [README](../../README.md),
> [CHANGELOG](../../CHANGELOG.md) ve [`docs/plan/`](README.md) kullanılmalıdır.

Bu dosya kapatılan ve kapatılamayan hataları/eksikleri listeler.

## Bu turda kapatıldı

| Konu | Kanıt |
|---|---|
| MCP araç girdileri gevşek doğrulanıyordu | `packages/mcp/src/security.ts`: katı zod şemaları, `LIMITS`, maskelenmiş hatalar; `security.test.ts` |
| Reverse yolları ve çıktı yolları sınırsızdı | `REVERSE_ROOTS` izin listesi (varsayılan cwd), yasak dizinler, çıktı yalnızca cwd/tmp altında; yol kaçışı testli |
| MCP çağrıları süresiz kalabiliyordu | `withTimeout` ile araç başına bütçe; zaman aşımı testi |
| Önbellekler sınırsız büyüyordu | `packages/core/src/lru.ts`; reverse sonuç memo'su 8 giriş / 5 dk, tokenizer memo'su 2.000 giriş / 30 dk, Mermaid state başına `WeakMap` |
| Sandbox sürücüsü her açılışta yükleniyordu | Ağır sürücü `dynamic import`; kimlikler `packages/sandbox/src/types.ts` altında |
| Test kapsamı dar boşluklar bırakıyordu | `lru`, `fuzz` (validators + chat), `concurrency`, MCP `security` testleri eklendi |
| `architect doctor --help` hata veriyordu | Ortak yardım: `--help`/`-h` her alt komutta çıkış 0; `cli-help.test.ts` |
| Mermaid şemaları render edilemiyordu | `readme-diagrams.test.ts`: README.md + README.tr.md blokları jsdom altında `mermaid.parse` ile geçti |
| OpenAPI/SQL entity çıkarımı yoktu | `components.schemas`/Swagger `definitions` entity'ye dönüşür; tip eşlemesi + `$ref` ilişkileri; `openapi.test.ts` (SQL çıkarımı hâlâ yok) |
| `node:sqlite` deneysel uyarısı | Uyarı yalnızca modül yüklenirken susturulur, dinleyiciler geri konur |
| Şema migrasyon çerçevesi yoktu | `PRAGMA user_version` + sıralı `MIGRATIONS`; `schemaVersion` 1, yeniden açılışta veri korunur |
| Web arayüzü bakım yükü | v2.3.0'da `web/`, `FRONTEND_SPEC.md`, `e2e/` ve Playwright yapılandırması kaldırıldı; sistem MCP sunucusu + HTTP API + CLI |

## Kapatılamayan / bilinçli kalanlar

1. **Gerçek sağlayıcı anahtarıyla `--record` denenmedi.** Uçtan uca HTTP yolu stub ile
   doğrulandı; OpenAI/Anthropic faturalı anahtarı oturumda yoktu.
2. **Tavily/Brave canlı yolları denenmedi.** Anahtar yok; yalnızca sahte `fetch` testleri
   ve DuckDuckGo canlı testi var.
3. **Docker imajı yerelde build edilmedi.** Makinede `docker` yok; CI `docker` işi imajı
   başarıyla derliyor.
4. **ajv meta-şema doğrulaması yok.** OpenAPI/AsyncAPI çıktıları yapısal kontrollerle
   doğrulanır; tam meta-şema doğrulaması eklenmedi.
5. **Sandbox `install + test` profilleri yok.** Yalnızca sürücü algılama + tek komut
   yürütme var; ağ üzerinden bağımlılık kurulumu bilinçli olarak eklenmedi.
6. **Modül sınırı kuralı lint değil test.** `@nx/enforce-module-boundaries` yerine
   `module-boundaries.test.ts`; editörde anlık uyarı vermez. `package.json` `exports`
   alt yolları (`/types` gibi) yasal sayılır, derin `src/` importları yasaktır.
7. **Kümeleme yok.** Kalıcılık yerelde SQLite (WAL + `busy_timeout`, çok süreçli yazmaya
   dayanıklı), barındırılan kurulumda Postgres + Drizzle migrasyonlarıdır; ama sunucu tek
   süreç olarak çalışır — veritabanı başına bir örnek, lider seçimi/yatay ölçekleme yok.
8. **Birlikte gelen web arayüzü yok.** Bu bilinçli bir ürün kararı: istemciler MCP
   araçlarını veya HTTP API'yi kullanır. *(Güncel not: 2.6.0'dan beri `/canvas` ve
   `/workspace/{id}` tuvalleri var; bu madde 2026-11-29 durumunu anlatır.)*
9. **Yerel mod tek kullanıcılıdır.** `OAUTH_ISSUER_URL` yokken her istek `pro` planındaki
   tek yerel kullanıcıya çözülür; kimlik doğrulama, kiracı ayrımı ve kullanıcı başına kota
   yalnızca OAuth yapılandırıldığında devreye girer (`packages/app/src/auth.ts`).

## Doğrulama özeti (2026-11-29, tarihsel)

- `pnpm typecheck` 9/9, `pnpm test` **358/358** (45 dosya, 8 paket). O günden bu yana
  test sayısı ve paketler büyüdü; güncel sayı README'dedir. Hukuk metinleri artık
  `archive/legal/` altında arşivde, kredi defteri ve `/api/credits` ise 2.6.0'dan beri var.
- `GET /` API karşılama JSON'u döner; `/app.js` ve `/styles.css` artık `404 not_found`.
- Canlı DuckDuckGo: `kubernetes` → 3 sonuç.
