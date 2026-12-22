# PROJECT-SUMMARY — AI Principal Architect (v2.8.1)

Yeni geliştirici devir teslim notu. Son güncelleme: 2026-12-22 (`v2.8.1`).

> Bu not kurulumu ve mimariyi anlatır; lansman durumu ve açık maddeler
> [`docs/guides/launch-checklist.md`](../guides/launch-checklist.md) içindedir. Eski sayılar
> veya kapanmış maddeler için [`docs/plan/known-issues.md`](known-issues.md) tarihsel belgedir.

## 1. Proje nerede?

**Klasör:** `/home/furkanarslangray/architect-studio` (bu çalışma kopyasında worktree)
**Branch:** `mvp` / `main` (çalışma dalı `freebuff/frontend-temizleme-ve-frontend-spec-olu-turma`)
**Durum:** v2.8.0 — Nx monorepo (13 proje), sohbet motoru, morluto/rea köprüsü, MCP
güvenlik sertleştirmesi, sınırlı önbellekler, hesaplar, beş planlı kota modeli, Polar
ödeme yolu, kiracı izolasyonu, sandbox sınırları ve tuval arayüzü tamamlandı. Depo bir MCP
sunucusu, HTTP API, CLI ve `/canvas` tuval sayfası olarak çalışır; hukuki metinler
[`archive/legal/`](../../archive/legal/README.md) altındadır (şu an arşivde, yayında değil). test/typecheck/check:links yeşil.

```bash
pnpm install
pnpm architect init . # .architect/config.json + istemci MCP dosyaları + AGENTS.md bloğu
pnpm dev              # nx run app:dev → http://localhost:3000 (yalnızca API)
pnpm mcp              # stdio MCP sunucusu
pnpm nx graph         # mimari harita, http://127.0.0.1:4211
```

Gereksinim: Node 24.22.1 (`.nvmrc`; `engines.node` = `^22.23.4 || ^24.22.1 || >=26.12.1`),
pnpm 12. Bağımlılıklar: `gpt-tokenizer`, `jszip`, `yaml`, `zod`,
`@modelcontextprotocol/sdk`, `mermaid`; geliştirme için `nx`, `tsx`, `typescript`,
`vitest`, `rea-agents`.

## 2. Proje ne yapıyor?

Doğal dildeki bir fikri, içe aktarılan `ArchState` JSON'unu veya tersine mühendislikle
çıkarılan bir mimariyi alır; doğrulanmış bir **ajan paketi** (ZIP) üretir.

```text
idea / ArchState / repository
  ──> (opsiyonel web search)
  ──> ideaToState() / parseState() / repoToState()
  ──> ArchState { nodes, edges, decisions, entities }
  ──> buildPackage()
        ├─ generators (OpenAPI / Prisma / AsyncAPI / Mermaid / docs / ADR)
        ├─ task packets (TASKS.md + tasks/T-*.md) — 8 dilde
        ├─ OpenCode agents
        ├─ validators (+ self-heal)
        ├─ metrics + MANIFEST
        └─ stream ZIP (sabit bellek)
  ──> (opsiyonel sandbox doğrulaması)
```

## 3. v2.0'da eklenenler

### Stream ZIP ve bellek

- `packages/packager/src/zip.ts`: `createZipStream` → `{ sizeBytes, stream() }`.
  JSZip `generateNodeStream` çıktısı Node `PassThrough`'a köprülenir; boyut sayan bir
  `Writable` ile arşiv belleğe alınmadan ölçülür.
- `build-package.ts` token metriğini dosya dosya hesaplar; tüm artifact'ları tek string'de
  birleştirmez.
- `packages/packager/tests/memory.test.ts`: 24 MB sıkıştırılamayan paket, `--expose-gc`
  ile ayrı süreçte profillenir; canlı heap yükün yarısının altında, tek chunk < 4 MB.

### 8 dilli i18n

- `packages/core/src/i18n/`: `en`, `tr`, `de`, `es`, `fr`, `pt`, `ja`, `zh`.
- `en` sözlüğü `MessageKey` üretir; diğerleri tam parity ile derlenir. Placeholder'lar
  korunur, eksik çeviri İngilizceye düşer.
- `/api/i18n`, `Accept-Language`, gövde `locale`, CLI `--locale`, doküman/ADR/görev
  paketleri ve manifest aynı kataloğu kullanır. Doğrulayıcılar dilden bağımsız yapısal
  kontroller yapar.

### Web arayüzü kaldırıldı (v2.3.0)

- `web/`, `FRONTEND_SPEC.md`, `e2e/` ve Playwright yapılandırması **silindi**; sistem
  MCP sunucusu + HTTP API + CLI olarak çalışır.
- `packages/app/src/server.ts` yalnızca API sunar; statik dosya katmanı ve `/js/*`
  yolları yoktur. `GET /` `200` + `application/json` ile karşılama yanıtı verir
  (ad, sürüm, `mode: "api"`, aktif `/api/*` uçları).
- Arayüz istemcileri artık MCP araçlarını (`architect_generate`, `architect_preview`,
  `architect_validate`, `architect_reverse_engineer`) veya HTTP API'yi kullanır.

### Tersine mühendislik (REA)

- `packages/reverse/src/index.ts`: `repoToState(root, options)`.
- Kaynaklar: kök/workspace `package.json`, `prisma/schema.prisma`, Compose dosyaları,
  ADR'ler ve UI bileşen dosyaları.
- Çıktı `sanitizeState` + `validateState`'ten geçer; bulgular/uyarılar raporlanır.
- CLI `--reverse`, API `POST /api/reverse` ve MCP `architect_reverse_engineer` aynı
  modülü kullanır.
- Entity'siz projelerde Prisma generator'ı generic `Item` modeline düşer.

### Multi-Sandbox Runner

- `packages/sandbox/src/index.ts`: `SandboxDriver` arayüzü + `detectSandboxes`,
  `resolveSandbox`, `runInSandbox`, `verifyPackage`.
- Sürücüler: `temp-dir`, `bwrap`, `podman`, `docker`, `firejail`, `systemd-run`.
- `auto` sırası: bwrap → podman → docker → firejail → systemd-run → temp-dir.
- Ortam allowlist'i (`PATH`, `LANG`, `HOME`, `TMPDIR`); API anahtarları geçmez.
  Kurulu olmayan sürücü için net hata, `fallback` ile güvenli `temp-dir` davranışı.
- CLI `--sandbox`, API `POST /api/sandbox` + `GET /api/sandboxes`, arayüz `SandboxPanel`.

### MCP sunucusu

- `packages/mcp/src/index.ts` + `tools.ts`; `@modelcontextprotocol/sdk` stdio taşıması.
- Araçlar: `architect_generate`, `architect_preview`, `architect_validate`,
  `architect_reverse_engineer`.
- `pnpm mcp`; istemci yapılandırmaları `docs/mcp.md`.

### Web araması

- `packages/app/src/web-search.ts`: `webSearch` + `formatSearchContext`.
- Sağlayıcılar: Tavily (`TAVILY_API_KEY`), Brave (`BRAVE_API_KEY`), anahtarsız DuckDuckGo.
- `runPipeline` içinde `ideaToState` öncesi çalışır; sonuç 4.000 karakterle sınırlanır.
- CLI `--web-search`, API `webSearch`, arayüz `SettingsDrawer` anahtarı.

## 4. v2.1'de eklenenler

### Mimar sohbeti (`packages/app/src/chat.ts`)

- `architectChat(state, message, options)` → `{ reply, state, changes, source, intent, notes }`.
- Deterministik ayrıştırıcı (TR + EN) niyetleri: `add-cache`, `add-database`, `add-queue`,
  `add-external`, `add-ui`, `add-field`, `remove-field`, `remove-component`,
  `split-services`, `describe`.
- Niyet ayrımı sıkılaştırıldı: alan ekleme yalnızca açık alan ifadesi, tip belirten
  identifier (`priorityCount int`) veya camelCase/snake_case identifier ile tetiklenir;
  "entity adı + ekle" cümlesi ve teknoloji adları (`cache`, `kafka`) alan sayılmaz.
- Mikroservis bölme yalnızca `mikroservis|microservices?` ya da servis kelimesi +
  `böl|split|ayır` ile çalışır; tek başına "böl" hiçbir şeyi değiştirmez.
- `Mikroservislere böl` her entity için bir servis üretir, `serviceId` atamalarını yeniler,
  veritabanı/kuyruk kenarlarını yeniden kurar ve ADR ekler.
- Her sonuç `sanitizeState` + `validateState` ile denetlenir; geçersiz bir değişiklik geri
  alınır ve not düşülür. `diffChanges` eklenen/silinen düğüm, kenar, entity ve alanları
  raporlar.
- BYOK modunda LLM `{reply, state}` döndürür; LLM hatası/geçersiz state durumunda
  deterministik sonuca düşülür (`notes` içinde nedeni yazılır).

### morluto/rea köprüsü (`packages/reverse/src/rea.ts`)

- `detectRea()` → `{ available, engine, binary, version, modes }`; `rea` / `rea-agents`
  PATH'te aranır, `ARCHITECT_REA_BIN` ile belirli bir kurulum gösterilebilir.
- Kuruluysa `rea analyze-javascript-application <path> --json` çalıştırılır; çıktı
  `--filter-output` ile ~54 KB'a indirilir (tam zarf ~34 MB), `normalized_result`
  dokümanı modül/asset/paket/endpoint/Electron bulgularına projekte edilir.
- Kurulu değilse yerleşik analizör: ELF/PE/Mach-O/WASM/SQLite imzaları, `.asar` başlığı,
  minified bundle imzaları, `.env.example` anahtar adları (değer okunmaz), Dockerfile,
  dış endpoint'ler. İki motor da aynı `evidence` şemasını üretir.
- `extractReaLimitations` REA'nın `limitations` alanını `rea.warnings`'a taşır;
  `mergeReaFindings` bulguları `ArchState`'e katar (veritabanı/kuyruk/dış servis düğümleri +
  `props.evidence`), `repoToStateWithRea` kaynak taraması ile birleştirir ve sonucu doğrular.
- Erişim: CLI `--use-rea`, `POST /api/reverse { useRea: true }`, MCP
  `architect_reverse_engineer { useRea: true }`, arayüz `ReverseForm` anahtarı.
- `rea-agents` launcher'ı Node `^22.23.4 || ^24.22.1 || >=26.12.1` ister; eski Node'da
  köprü sessizce değil, `rea.engine: "static"` + uyarı ile yerleşik analizöre düşer.

### Güvenlik, sözleşme ve kurulum sertleştirmesi (2026-11-24)

#### `/api/reverse` sınırları (`reverse-guard.ts`, `reverse-queue.ts`, `listen-host.ts`)

- `resolveReversePath`: `path.resolve` + `fs.realpath` ile `..` normalize edilir ve symlink
  çözülür; aday `REVERSE_ROOTS` köklerinden birinin altında değilse `ReversePathError`.
- Kök listesi boşsa eski davranış korunur, **ama** `HOST` loopback dışındaysa istek artık
  `403 reverse_disabled` ile reddedilir (yalnızca uyarı değil).
- `createReverseQueue`: FIFO, varsayılan `REVERSE_CONCURRENCY=2`; `REVERSE_QUEUE_TIMEOUT_MS`
  (30 sn) aşan bekleyen istek `429 reverse_busy`, `REVERSE_TIMEOUT_MS` (120 sn) aşan iş
  `504 reverse_timeout`; `rea` alt sürecine de aynı bütçe geçer.
- `HOST` varsayılanı `127.0.0.1`; Docker imajı `HOST=0.0.0.0` + `REVERSE_ROOTS=/workspace`
  ile gelir, yani konteyner ağdan erişilebilir ama yalnızca bağlanan çalışma alanını okur.
- Reddedilen yollarda çözümlenmiş yol istemciye döndürülmez.

#### HTTP sözleşmesi (`packages/app/src/contract.ts`)

- Uç başına zod şeması, ortak hata zarfı (`error`/`code`/`details`), `ENDPOINTS` ve
  `ERROR_CODES` listeleri; `/api/generate` için yanıt başlıkları (`x-validation`,
  `x-task-count`, `x-entities`, `x-tokenizer`, `x-locale`) da şemalı.
- `packages/app/tests/contract.test.ts`: her uç pozitif senaryoyla, 8 hata senaryosu `code`
  ile doğrulanır; state hem sözleşme şemasından hem `core.safeParseState`'ten geçer;
  `ENDPOINTS` listesi sunucunun gerçek rotalarıyla eşleşir.
- Testler iki gerçek uyuşmazlık yakaladı ve spec düzeltildi: `locales` düz string değil
  `[{ id, label }]` nesneleridir; paket `wave` alanı sayı değil string grup kimliğidir
  (`"wave-0"`). Ayrıca `temp-dir` sürücüsünde `workspace` boş dönebilir.
- Hata kodları: `path_not_allowed` (400), `reverse_busy` (429), `reverse_timeout`
  (504), `reverse_disabled` (403) — hepsi `packages/app/src/contract.ts` `ERROR_CODES`
  listesinde.

#### `architect init` (`packages/app/src/init.ts`)

- `pnpm architect init [dir] [--client cursor|claude|opencode|freebuff|all] [--force]`.
- Yazar: `.architect/config.json` (client, MCP komutu, `reverseRoots` = hedef dizin,
  paket/test çalıştırıcı), `.cursor/mcp.json`, `.mcp.json`, `opencode.json` ve `AGENTS.md`
  içindeki `<!-- architect:start --> … <!-- architect:end -->` bloğu.
- İdempotent: ikinci koşu hiçbir dosyayı yazmaz; `AGENTS.md`'de yalnızca kendi bloğunu
  günceller, sahibi olmadığı dosyalara `--force` olmadan dokunmaz. Freebuff için dosya
  yazmaz, MCP ekranından ekleme notu düşer.

#### Araç zinciri hizalaması

- `.nvmrc` = `24.22.1`, `engines.node` = `^22.23.4 || ^24.22.1 || >=26.12.1`, CI
  `node-version-file: .nvmrc`, Docker `node:24-alpine`, `@types/node` `^24` (lockfile
  `24.19.4`). `rea` launcher'ı bu aralığın dışında sessizce `static` motora düşer.
- `.env.example` içinde `HOST` yorumda tutulur (Docker `--env-file` loopback'e bağlamasın).

#### Artımlı reverse + SSE iş akışı

- `packages/reverse/src/cache.ts`: `fingerprintKey` envanteri (yol, boyut, mtime), analizörün
  okuduğu dosyaların SHA-256 içeriğini (manifest, Prisma, Compose, ADR, `.env.example`,
  Dockerfile; ≤64 KB) ve seçenekleri hash'ler. `readCache`/`writeCache` atomik yazar
  (tmp + rename), 24 saat TTL uygular; `ARCHITECT_CACHE_DIR` yolu, `REVERSE_CACHE=0` kapatır.
- `repoToStateCached` (`packages/reverse/src/index.ts`): isabet varsa parse/merge/validate ve
  `rea` alt süreci atlanır; `cacheHit` alanı döner. `POST /api/reverse { cache: false }` atlar.
- `packages/app/src/jobs.ts`: süreç içi iş deposu (5 dk TTL, 50 iş, abonelik tabanlı akış).
- `POST /api/reverse/jobs` → `202 { jobId, status, events }`; `GET /api/reverse/jobs/:id`
  durum + olay geçmişi; `GET /api/reverse/jobs/:id/events` `text/event-stream` ile
  `scan → rea → merge → validate → done|error` akıtır. `seq` artımlıdır; biten işe sonradan
  bağlanan istemci tüm geçmişi alır ve akış kapanır. Aynı yol allowlist'i ve kuyruk geçerli.
- Doğrulama: 233 → 241 test; doctor `--write` ve deterministik ZIP testleri eklendi.
- Ölçüm (bu makine): 391 dosyalık fixture **104,9 ms → 16,3 ms (6,4x)**; depo 60,3 → 9,5 ms
  (6,3x); manifest düzenlenince `cacheHit: false`. Anahtar artık çözümlenmiş kök dizini de
  içerir: aynı içerikli iki ayrı checkout ayrı girdi üretir (testle doğrulandı).

#### Proje ve revizyon geçmişi (SQLite)

- `packages/app/src/store.ts`: `node:sqlite` (`DatabaseSync`) üzerinde `projects`,
  `revisions`, `packages` tabloları; her yazma `randomUUID` + ISO zaman damgası üretir.
  `better-sqlite3` kurulmadı (yeni bağımlılık/native derleme yok).
- `createProjectStore({ path })` yolu yoksa `:memory:` kullanır; dosya açılamazsa belleğe
  düşer. `createServer()` `ARCHITECT_DB` yoksa bellekte kalır, `pnpm start` varsayılanı
  `.architect/architect.db`.
- Uçlar: `GET/POST /api/projects`, `GET /api/projects/:id`, `GET/POST
  /api/projects/:id/revisions`, `POST /api/projects/:id/restore/:revisionId`. Restore
  seçilen state'i yeni bir revizyon olarak yazar (`source: "restore"`); liste state taşımaz.
- `/api/generate` gövdesinde `projectId` varsa ZIP'in `sha256`/boyutu `packages` tablosuna
  kaydedilir; `GET /api/projects/:id` `packages` sayısını döner.
- Sınırlar: proje başına en yeni 50 revizyon, 256 KB gövde, mevcut rate limit; boş/uzun ad
  `400 invalid_name`. Doğrulama: `store.test.ts` 7 (biri iki süreçli yazma), `projects.test.ts` 5,
  `projects-cli.test.ts` 3 test.
- Çok süreçli yazma: WAL + `busy_timeout=5000` + `SQLITE_BUSY` retry'ı (5 deneme).
- CLI: `packages/app/src/projects-cli.ts` → `architect projects list|show|save|restore [--db]`.
- Güvenlik: sandbox `spawn(..., { shell: false })` + argv string doğrulaması; `pnpm mcp` stdio
  girişi gerçek `initialize`/`tools/list` el sıkışmasıyla testli; zod 4.6.7 + vitest 5.1.2.
- Node: `devEngines.runtime` = 24.22.1; `pnpm <script>` sistem Node'u eski olsa da bu runtime'ı
  kullanır, REA köprüsü gerçek motorda çalışır (fixture: `rea` 6.10.1, 3 bulgu, 6,5 sn).

#### `architect doctor`

- `packages/app/src/doctor.ts`: `doctorProject` kaydedilmiş state ile `repoToState(root)`
  sonucunu karşılaştırır; `compareStates` node/edge/entity/field/decision bazında
  `added|removed|updated` üretir. `validateState` hataları da rapora girer.
- CLI: `pnpm architect doctor [dir] [--state <path>] [--json] [--fail-on-drift]`;
  çıkış **0** temiz, **1** `--fail-on-drift` + kayma, **2** state yok/bozuk.
- `--write` state dosyasını üretir (yoksa oluşturur, varsa tazeler); bozuk/şema dışı dosya
  da `--write` ile yeniden yazılır (çıkış 0), `--write` yoksa çıkış 2 kalır; ipucu artık
  `doctor --write`'a yönlendirir.
- Sınır: üretilmiş `openapi.yaml`/`ARCHITECTURE.md` geri ayrıştırılmaz, kayma yapısaldır.

#### CI düzeltmeleri (2026-11-26)

- `verify` işi: `rea.test.ts` içindeki "derives a valid state…" testi, PATH'te bulunan
  gerçek `rea` CLI'sını (devDependency `rea-agents` → `node_modules/.bin/rea`) seçtiği için
  `static` beklerken `rea` alıyordu. Test `rea: { staticOnly: true }` ile sabitlendi; CI
  benzeri PATH (çalışan sahte `rea`) ile doğrulandı.
- `docker` işi: Dockerfile kaldırılmış `web/` dizinini kopyalıyordu (`"/web": not found`).
  `COPY web ./web` kaldırıldı; tüm COPY kaynaklarının varlığı betikle kontrol edildi.

#### Deterministik ZIP (Plan §6)

- `zip.ts`: girdi zaman damgası `1980-01-01T00:00:00Z`, `unixPermissions: 0o644`, adlara göre
  sabit sıralama, `platform: "UNIX"`; `store`/`deflate` profilleri seçilebilir.
- `ZipStream.sha256`: ölçüm geçişinde arşiv baytlarından hesaplanır (ekstra tampon yok).
- `/api/generate` → `X-Package-SHA256`; CLI → `Package SHA-256:` satırı; `--reproducible`
  veya `REPRODUCIBLE=1` `state_to_package_ms` metriğini sıfırlar.
- Doğrulama: aynı fixture iki ayrı süreçte `6d6870…7cb1` hash'ini verdi; testler byte eşitliği,
  giriş tarih/modları ve iki sıkıştırma profilini kapsıyor.

#### Kalite kapısı ve CPU/RAM optimizasyonu (2026-11-24)

- Optimizasyon öncesi kapı (hepsi geçti): tam test paketi, `typecheck` (9 proje), JSON
  yapılandırmaların ayrıştırılması, sır taraması (izlenen dosyalar), `only/skip` kalıntısı
  yokluğu, Nx proje sayısı (9), README/PROJECT-SUMMARY test sayıları.
- Optimizasyonlar: `repoToStateCached` artık dizini **bir kez** yürür (`inventory` seçeneği
  ile sonuç `repoToState`'e geçer), `scan` tek `statSync` çağrısından `size` + `mtimeMs`
  üretir, içerik özetleri (path,size,mtime) ile 4096 girişlik memo'da tutulur, son 4 sonuç
  süreç içi memo'da saklanır (JSON parse atlanır) ve `skipped` listesi 200 girdiyle sınırlıdır.
- Sonuç (391 dosyalık fixture): soğuk **110,5 → 52,9 ms**, sıcak **18,7 → 5,8 ms**, sıcak
  yolda dosya okuması **12 → 0**, heap **10–14 MB → 11–13 MB**.

## v2.6.0'da eklenenler (2026-12-14)

- **Tuval (P0.10):** `packages/app/src/canvas-page.ts` tek HTML belgesini dizede tutar;
  `/canvas`, `/workspace`, `/workspace/{id}` ve `/workspace/{id}/uret` onu sunar. React yok,
  derleme adımı yok; durum `PUT /api/projects/{id}/canvas` ile sunucuya ayrı revizyon olarak
  kaydedilir ve sayfa açılışta son durumu sunucudan okur (`localStorage` yalnız yedektir).
- **Önizleme ve üretim akışı:** `POST /api/preview` özeti ayrı panelde; `POST /api/generate`
  ZIP'i, `POST /api/sandbox` gerçek `stdout`, `stderr` ve `exitCode`'u verir. `402` ve `503`
  bantları; sahte yanıt yok.
- **Ödeme yolu (P0.4):** `POST /api/billing/checkout`, imzası süreç içinde doğrulanan
  `POST /api/webhooks/polar`, tekrar oynatmaya dayanıklı işleme; `BILLING_ENABLED` kapalıyken
  `503 billing_disabled`.
- **API anahtarları (P0.7'nin anahtar yarısı):** `/api/keys` ile `arch_live_*` oluşturma,
  listeleme (önek) ve iptal.
- **Kiracı izolasyonu (S2):** hesap kendi projelerine, revizyonlarına, anahtarlarına ve
  kullanımına sahiptir; başkasının kimliği `403 forbidden`, bilinmeyen kimlik `404`.
  Postgres'te beş tabloda `user_id` + satır düzeyi güvenlik (`0006_tenant_isolation.sql`).
- **Prompt injection (S3):** web sonuçları tek `<untrusted web results>` bloğunda, her satır
  `source_url` + `retrieved_at` taşır; talimat benzeri satırlar `[flagged]` ile işaretlenir.
- **Sandbox sınırları (S4):** 30 sn bütçe süreç grubunu sonlandırır, çıktı 256 KiB'te durur,
  `bwrap` `--noroot --caps.drop=all --seccomp` ile çalışır, API anahtarı alt sürece geçmez.
- **Hukuki metinler:** `archive/legal/` altında dört metin (TR + EN) ve `archive/legal/README.md`;
  doldurulacak alanlar `⟨DOLDUR⟩` olarak işaretli.
- **Hukuk metinleri durumu:** hukuk metinleri 2026-12-15'te arşive alındı; ürün oturunca yeniden ele alınacak.
- **Kredi defteri aylık kotanın yanında çalışır:** kotalar aylık sayaçtır
  (`packages/billing/src/plans.ts`); bakiye ve hareketler `packages/db` içindeki
  kredi defterinde tutulur ve `GET /api/credits` ile okunur
  (`docs/adr/0002-credit-ledger.md`). Kredi yükleme/iade ucu ve sandbox kullanımının
  krediden düşülmesi hâlâ karar bekliyor.

## 5. Nx monorepo

- `nx.json`: `defaultBase: main`, `useDaemonProcess: false`, `namedInputs`
  (`default`/`production`/`sharedGlobals`) ve `test`/`typecheck` için `cache: true`.
- `tsconfig.base.json` ortak derleyici ayarları + `@architect-studio/workspace-plugin`
  path eşlemesi; kök `tsconfig.json` yalnızca `packages/**` ve `vitest.config.ts` içerir.
- Paketler arası import'lar göreli (`../../core/src/state`) olduğu için kenarlar her
  `project.json` içindeki `implicitDependencies` ile bildirilir: app → core, generators,
  packager, reverse, sandbox, validators; packager → core, generators, validators;
  mcp → app, core, generators, packager, reverse, validators; generators/reverse → core.
- 13 proje: `core`, `generators`, `validators`, `packager`, `app`, `reverse`, `sandbox`,
  `mcp`, `billing`, `db`, `cloud`, `test-utils`, `nx-plugin`. Her biri kendi `project.json` (`typecheck`, çoğunda `test`) ve
  `tsconfig.json` dosyasına sahip; hedefler `nx:run-commands` ile `tsc`/`vitest` çağırır.
- Kök script'ler Nx'e bağlı: `dev`/`start` → `nx run app:*`, `test`/`typecheck` →
  `nx run-many`, `build` → `run-many -t typecheck test`, `affected` → `nx affected`.
- `pnpm-workspace.yaml`: `packages/*` + `allowBuilds` (`esbuild`, `nx`, `frida: false`).
- `.nx/` git'e girmez (önbellek).
- Mimari harita: `pnpm nx graph --host 127.0.0.1 --port 4211` canlı proje grafiği,
  `pnpm nx graph --file=graph.html` statik çıktı.

### Yerel Nx generator'ı (`packages/nx-plugin`)

- `@architect-studio/workspace-plugin`: `package.json`, `generators.json`,
  `project.json` (`nx-plugin`), `src/index.ts`, `src/generators/package/{generator.ts,schema.json}`.
- `package` generator'ı depo kurallarıyla yeni kütüphane üretir:
  `packages/<ad>/project.json` (typecheck + test hedefleri), `tsconfig.json`,
  `src/index.ts`, `tests/<ad>.test.ts`. Kebab-case dışı ad ve var olan dizin reddedilir.
- Kullanım: `pnpm nx g @architect-studio/workspace-plugin:package order-flow --dry-run`
  (Nx 24 yol tabanlı generator çağrısını desteklemediği için plugin + tsconfig path
  eşlemesi kullanılıyor).

## 6. Dosya yapısı

```text
architect-studio/
├─ package.json                 # Nx script'leri, bağımlılıklar
├─ nx.json / tsconfig.base.json / tsconfig.json / vitest.config.ts
├─ Dockerfile / .env.example / LICENSE
├─ .github/workflows/ci.yml
├─ examples/architecture.json
├─ README.md / PROJECT-SUMMARY.md / OPEN-ISSUES.md
├─ docs/mcp.md
└─ packages/
   ├─ core/        # state, diff, i18n, tokenizer, metrics, task-packet
   ├─ generators/  # openapi, prisma, asyncapi, mermaid, docs
   ├─ validators/  # deterministik doğrulama + self-heal
   ├─ packager/    # stream ZIP, metrics, manifest, OpenCode agents
   ├─ app/         # demo/LLM, chat, web-search, pipeline, server, CLI, init, contract
   ├─ reverse/     # repoToState + rea.ts (morluto/rea köprüsü)
   ├─ sandbox/     # çoklu sandbox sürücüleri
   ├─ mcp/         # MCP araçları + stdio sunucusu
   ├─ billing/     # beş plan, kota/hak ediş, deneme, Polar webhook'ları
   ├─ db/          # Drizzle şeması, Postgres depoları, kiracı satırları, API anahtarları
   ├─ cloud/       # S3 / R2 nesne deposu + presigned indirme
   ├─ cli/         # yayınlanan archstudio paketi
   ├─ test-utils/  # paylaşılan test fixture'ları
   └─ nx-plugin/   # yerel Nx plugin + package generator'ı
```

## 7. Doğrulanmış sonuçlar

| Kontrol | Sonuç |
|---|---|
| `pnpm test` | 112 dosya, 730 test: 721 geçti, 9 atlandı (2026-12-22, v2.8.1; `pnpm exec vitest run`) |
| Deterministik ZIP | 5 test: iki koşu aynı hash/bayt, sabit tarih+mod, store/deflate, `REPRODUCIBLE=1` |
| `doctor --write` | 5 test: state oluşturma, tazeleme, bozuk JSON/şema onarımı, özel `--state` yolu |
| `architect doctor` | 15 test: temiz repo, eklenen düğüm/alan, silinen entity/alan, bozuk state, çıkış 0/1/2, `--json` |
| CPU/RAM optimizasyonu | cold 110,5 → 52,9 ms, warm 18,7 → 5,8 ms, sıcak yolda okuma 12 → 0, heap düz |
| Reverse yol güvenliği | allowlist + realpath (symlink/`..` reddedilir); loopback dışı HOST + boş `REVERSE_ROOTS` → `403 reverse_disabled`; kuyruk 2 eşzamanlı, `reverse_busy`/`reverse_timeout` testli |
| Şema sürümleme | 12 test: `version` eksik → 1 + uyarı (`parseStateReport` / `safeParseStateReport` uyarıyı taşır), `version: 99` → `UnsupportedStateVersionError`, `safeParseState` alan hatası, `archState@1` JSON Schema sabitleri, sayı-olmayan sürüm reddi |
| Proje/revizyon deposu | 18 test: proje oluşturma, iki revizyon + ilkine dönüş (state birebir), revizyon tavanı, dosyadan yeniden açma, bozuk yola bellek fallback'i, paket kaydı, iki worker sürecinin aynı dosyaya 20 revizyon yazması; HTTP akışı `201`/`404`/`400 invalid_name`/`invalid_state`; CLI `list/show/save/restore`, `--db=` biçimi ve çıkış 1/2 kodları |
| Korpus şema uyumu | 25 test: 11 korpus dosyası zod `ArchStateSchema` ile parse edilir, zorunlu alanlar (node/edge/decision/entity/field) açıkça kontrol edilir, `ARCH_STATE_JSON_SCHEMA` required listeleri zod davranışıyla karşılaştırılır |
| Sözleşme testleri | 17 test: uç şemaları, 8 hata kodu, ZIP başlıkları ve migrasyon uyarısının `stateWarnings` / `X-State-Warnings` olarak görünmesi |
| `architect init` | 13 test: config + 3 istemci dosyası + AGENTS.md bloğu; ikinci koşu hiçbir şey yazmıyor |
| Artımlı reverse | 391 dosyalık fixture cold 104,9 ms → warm medyan 16,3 ms (**6,4x**); depo 60,3 → 9,5 ms (6,3x); manifest düzenlenince `cacheHit: false` |
| SSE iş akışı | `POST /api/reverse/jobs` → `scan/rea/merge/validate/done`; `GET .../events` `text/event-stream`; geç bağlanma geçmişi alır |
| Docker imajı | `node:24-alpine`, `HOST=0.0.0.0`, `REVERSE_ROOTS=/workspace` — imaj build edilmedi, yalnızca dosya düzeyinde değişti |
| `pnpm typecheck` | 13 proje temiz |
| `pnpm install` | temiz (allowBuilds ile ignored-build uyarısı yok) |
| Stream ZIP bellek profili | 24 MB paket, canlı heap < yükün ½'si, chunk < 4 MB |
| 54 düğümlü mimari | süre bütçesi içinde, 20 eşzamanlı önizleme, fuzz/E2E indirme |
| CLI sandbox | `temp-dir` ve bu makinede `auto → bwrap`, çıkış 0 |
| CLI reverse | mevcut repo analizi → geçerli `ArchState` + paket |
| API reverse (HTTP) | `POST /api/reverse { useRea: true }` gerçek fixture'da `200`, `rea.engine: "rea"`, 4 REA bulgusu, 1 artifact |
| 8 dil | katalog parity + yerelleştirilmiş doküman/manifest doğrulaması |
| API | preview/generate/reverse/sandbox/sandboxes/chat/rea uçları testli; `GET /` `200` API karşılama JSON'u döner |
| MCP | dört araç, ZIP yazımı, hata içerikleri ve `useRea` testli; `pnpm mcp` stdio girişi gerçek `initialize` + `tools/list` ile testli |
| Güvenlik | zod 4.6.7 + vitest 5.1.2 (GHSA yamaları), sandbox `shell: false` argv yürütme testi, MCP tarayıcı el sıkışması |
| Sohbet | TR/EN niyetler, tip çıkarımı, mikroservis bölme, LLM fallback ve `/api/chat` testli |
| REA köprüsü | sahte `rea` CLI'ı, `normalized_result` zarfı, Evidence projeksiyonu, ASAR/ELF/env/Dockerfile analizi testli |
| Nx generator | `--dry-run` + gerçek üretim; üretilen paket `tsc` temiz, Vitest 1/1 geçti |
| Paket alias'ları + sınır | Tüm paketler `@architect-studio/*` adıyla ve `src/index.ts` genel girişiyle import edilir; derin/göreli çapraz import ve uygulama→tooling bağımlılığı testle yasak; `implicitDependencies` kaldırıldı |
| Prompt-injection sınırı | Web sonuçları tek `<untrusted web results>` bloğunda, her satır `source_url` + `retrieved_at` taşır; talimat benzeri satırlar `[flagged]` ile işaretlenir ama atılmaz; kaynaksız dış düğümler nota yazılır (4 test) |
| Eval koşum takımı | `pnpm eval` kayıtlardan anahtarsız 2/2 vaka geçti (ort. 294 token); eksik kayıt açık hata, `--record` yerel OpenAI-uyumlu stub'a karşı HTTP üzerinden doğrulandı (6 test) |
| MCP güvenliği | Katı zod şemaları, `REVERSE_ROOTS` izin listesi, yasak dizin reddi, çıktı yolu kısıtlaması, zaman aşımı ve maskelenmiş hata testleri (`packages/mcp/tests/security.test.ts`) |
| OpenAPI reverse | `components.schemas`/Swagger `definitions` entity'lere dönüşür; tip eşlemesi (uuid/int/float/decimal/datetime/json) ve `$ref` ilişkileri (2 test) |
| Şema migrasyonu | `PRAGMA user_version` + sıralı migrasyon çerçevesi; `schemaVersion` 1 olarak damgalanır, dosya yeniden açıldığında veri korunur (1 test) |
| CLI yardımı | `--help`/`-h` her alt komutta çalışır (`doctor --help` artık çıkış 0), `--version` kök sürümü yazar (3 test) |
| README diyagramları | README.md ve README.tr.md'deki 22 Mermaid bloğu jsdom + mermaid.parse ile doğrulandı (2 test) |
| Canlı arama | DuckDuckGo anahtarsız yolu gerçek ağa karşı denendi (`kubernetes` → 3 sonuç, URL döndü) |

Güncel toplam **730 test, 112 dosya** (2026-12-22, v2.8.1). Paket başına sayılar sık
kaydığı için burada tutulmaz; `pnpm exec vitest run` çıktısından okunur.

## 8. Kalan sınırlar (bilinçli)

- Kimlik doğrulama ve kullanıcı/oturum yok. Kalıcılık opt-in: `ARCHITECT_DB` verilmezse depo
  in-memory kalır. Dosya modunda birden çok süreç yazabilir (WAL + `busy_timeout = 5000`,
  JavaScript tarafında retry döngüsü yok); kümeleme, migrasyon çerçevesi veya uzak veritabanı
  yoktur.
- Rate limit süreç başına; çok örnekli dağıtımda paylaşılmaz.
- **Tuval ayrı bir web uygulaması değil, sunucu desteklidir:** `/canvas` ve
  `/workspace/{id}` tek HTML belgesi sunar; ayrı React uygulaması yoktur. Tuval durumu
  sunucudaki revizyonlardan okunur ve oraya yazılır (`PUT /api/projects/{id}/canvas`);
  `localStorage` yalnız sunucuda state yokken yedektir, kaynak değildir. Eski `version`
  `409 version_conflict` döner.
- Görev metinleri şablon; LLM yalnızca state üretir. Kabul kriterleri hedef repoda
  çalıştırılmaz.
- Sandbox `podman`/`docker` sürücüleri imajın önceden çekilmiş olmasını bekler; Docker
  soketi konteyner içinde ayrıca verilmelidir.
- Web araması anahtarsız modda DuckDuckGo instant-answer kalitesine bağlıdır.
- Tam OpenAPI/AsyncAPI meta-şema doğrulaması yerine yapısal kontroller kullanılır.
- `rea` köprüsü Node `^22.23.4 || ^24.22.1 || >=26.12.1` ister; aksi halde yerleşik
  analizör kullanılır.
- `/api/reverse` kimlik doğrulaması istemez: loopback dışına açıldığında `REVERSE_ROOTS`
  zorunludur, yoksa uç `403 reverse_disabled` döner. Kuyruk ve süre bütçeleri süreç içidir,
  çok örnekli dağıtımda paylaşılmaz.
- Sözleşmenin kaynağı `packages/app/src/contract.ts` şemalarıdır; sözleşme testleri
  gerçek yanıtları bu şemalara karşı doğrular. Şemayı güncellemeden uç eklemek/kaldırmak
  `pnpm test`'i kırar.

## 9. Yeni geliştirici için ilk adımlar

1. `pnpm test && pnpm typecheck` (Nx önbelleği ile hızlı).
2. `pnpm nx graph` ile 13 projenin bağımlılık haritasını gör.
3. `pnpm dev`; `curl -s localhost:3000/api/health` ve `POST /api/preview` ile API'yi dene.
4. `docs/mcp.md` ile MCP istemcisini bağla; dört aracı gerçek bir istemciden dene.
5. `pnpm nx g @architect-studio/workspace-plugin:package <ad> --dry-run` ile yeni paket
   iskeletini gör.
6. `pnpm generate -- --reverse . --use-rea --sandbox auto` ile REA + sandbox akışını gör.
7. `pnpm mcp` ve `docs/mcp.md` ile bir MCP istemcisine bağlan.
8. Sonraki iyileştirme adayları:
   - Tam OpenAPI/AsyncAPI meta-şema doğrulaması (ajv + spec şemaları).
   - Sandbox içinde `install + test` çalıştıran paket doğrulama profilleri.
   - REA'da OpenAPI/SQL kaynaklarından ek entity çıkarımı.
   - `nx-plugin` için `create-package` dışında `generator`/`executor` şablonları.

## 10. Faydalı komutlar

```bash
pnpm dev                                  # nx run app:dev (API, :3000)
pnpm test / pnpm typecheck / pnpm build
pnpm affected                             # nx affected -t typecheck test
pnpm nx graph --host 127.0.0.1 --port 4211
pnpm nx show projects
pnpm nx run app:dev
pnpm nx g @architect-studio/workspace-plugin:package <ad> --dry-run
pnpm mcp
pnpm architect init . --client all         # yapılandırma + MCP dosyaları + AGENTS.md bloğu
pnpm architect doctor . --fail-on-drift    # kaydedilmiş mimari ile depo arasındaki kayma (CI)
pnpm architect doctor . --write             # state dosyasını üret/tazele

# Demo paket
pnpm generate -- --idea "Postgres, Redis events, React storefront" --demo

# Tersine mühendislik + sandbox
pnpm generate -- --reverse ../my-project --use-rea --sandbox auto --out out/reverse.zip

# Türkçe + web araması
pnpm generate -- --idea "..." --demo --locale tr --web-search

# Mevcut state'ten paket + dizine açma
pnpm generate -- --json examples/architecture.json --out out/package.zip --extract out/package

# Docker
docker build -t architect-studio .
docker run --rm -p 3000:3000 -v "$PWD:/workspace" architect-studio
```
