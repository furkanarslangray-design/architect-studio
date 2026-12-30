<div align="center">

# AI Principal Architect

**Bir fikri — veya mevcut bir depoyu — kodlama ajanlarının düşük token ile inşa edebileceği doğrulanmış bir ajan paketine çevirir.**

![Architect Studio: bir fikir, katmanlı ve doğrulanmış bir ajan paketine dönüşür — MCP sunucusu ve HTTP API](docs/assets/social-preview.png)

[![CI status](https://github.com/furkanarslangray-design/architect-studio/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/furkanarslangray-design/architect-studio/actions/workflows/ci.yml)
[![Docs site status](https://github.com/furkanarslangray-design/architect-studio/actions/workflows/docs.yml/badge.svg?branch=main)](https://furkanarslangray-design.github.io/architect-studio/)
[![Latest release](https://img.shields.io/github/v/release/furkanarslangray-design/architect-studio?sort=semver&display_name=tag)](https://github.com/furkanarslangray-design/architect-studio/releases)
[![npm sürümü](https://img.shields.io/npm/v/archstudio?label=npm'de%20yay%C4%B1nda)](https://www.npmjs.com/package/archstudio)
[![Last commit](https://img.shields.io/github/last-commit/furkanarslangray-design/architect-studio)](https://github.com/furkanarslangray-design/architect-studio/commits/main)
[![Commit activity](https://img.shields.io/github/commit-activity/total/furkanarslangray-design/architect-studio)](https://github.com/furkanarslangray-design/architect-studio/graphs/commit-activity)
[![Open issues](https://img.shields.io/github/issues/furkanarslangray-design/architect-studio)](https://github.com/furkanarslangray-design/architect-studio/issues)
[![Open pull requests](https://img.shields.io/github/issues-pr/furkanarslangray-design/architect-studio)](https://github.com/furkanarslangray-design/architect-studio/pulls)
[![Stars](https://img.shields.io/github/stars/furkanarslangray-design/architect-studio)](https://github.com/furkanarslangray-design/architect-studio/stargazers)
[![License](https://img.shields.io/github/license/furkanarslangray-design/architect-studio)](LICENSE)
[![Node version](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Ffurkanarslangray-design%2Farchitect-studio%2Fmain%2Fpackage.json&query=%24.devEngines.runtime.version&label=node&logo=node.js&logoColor=white&color=339933)](package.json)
[![CodeQL status](https://github.com/furkanarslangray-design/architect-studio/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/furkanarslangray-design/architect-studio/actions/workflows/codeql.yml)
[![Semgrep status](https://github.com/furkanarslangray-design/architect-studio/actions/workflows/semgrep.yml/badge.svg?branch=main)](https://github.com/furkanarslangray-design/architect-studio/actions/workflows/semgrep.yml)
[![M8ven Verified](https://m8ven.ai/badge/mcp/furkanarslangray-design-architect-studio-hx6k8f?variant=verified)](https://m8ven.ai/mcp/furkanarslangray-design-architect-studio-hx6k8f?s=readme)

> **Dil / Language:** [Türkçe](README.tr.md) | [English](README.md)
> **Canlı demo:** https://architect-studio.onrender.com

</div>

![Koyu zümrüt temada gerçek Architect Studio ekranları: /giris giriş ve /workspace workspace listesi, çalışan uygulamadan alınmış ekran görüntüleri](docs/assets/demo.svg)

[**Canlı demo:** architect-studio.onrender.com](https://architect-studio.onrender.com) — ücretsiz Render örneği; boşta kaldıktan sonraki ilk istek 30–60 sn sürer.

Architect Studio açık kaynak, BYOK öncelikli bir **mimari derleyicidir**. Bir cümleyi, bir
`ArchState` JSON'unu veya mevcut bir depoyu kodlama ajanının inşa edebileceği bir pakete
çevirir: mimari dokümanı, ADR'ler, OpenAPI/AsyncAPI/Prisma sözleşmeleri, Mermaid diyagramı,
token bütçeli bağımsız görev paketleri ve deterministik, akışlı bir ZIP. Aynı boru hattı CLI,
HTTP API, MCP sunucusu ve birlikte gelen ekranlarla (`/giris`, `/workspace`, `/canvas`,
`/hesap/plan`, `/hesap/ayarlar`) sunulur.

### Neden Architect Studio

- **Fikir → mimari → paket.** Tek boru hattı, tek sözleşme (`ArchState`); her arayüz
  bayt-bayt aynı çıktıyı üretir.
- **Depo girer, mimari çıkar.** `repoToState` manifestleri, Prisma'yı, Compose'u, ADR'leri ve
  bileşen dosyalarını okur; opsiyonel `morluto/rea` köprüsü ikili düzeyinde bulgular ekler.
- **MCP öncelikli.** stdio ve Streamable HTTP üzerinden dört araç; Claude Code, Claude
  Desktop, Cursor, VS Code ve OpenCode aynı paketten inşa eder.
- **Ekranlar kutuda gelir.** `pnpm start` `/giris` (giriş/kayıt), `/workspace` (kartlarla
  workspace listesi; oluştur, yeniden adlandır, sil), `/hesap/plan` (kota, kredi, kullanım),
  `/hesap/ayarlar` (profil, API anahtarları, oturumlar) ve `/canvas` tuvalini sunar. Düz
  HTML/CSS/JS; derlenecek ayrı bir uygulama yok.
- **Deterministik ve doğrulanmış.** Sabit ZIP zaman damgası ve sıralaması, kararlı `sha256`,
  self-heal'li deterministik doğrulama ve opsiyonel sandbox doğrulaması.
- **Yerel öncelikli, istendiğinde barındırılan.** Varsayılan loopback ve satıcı çağrısı yok;
  barındırılan yol Postgres kiracılığı, hesaplar ve oturumlar, işlem e-postaları,
  OAuth 2.1/API anahtarları, R2/S3 indirmeleri, Polar faturalandırması ve webhook
  güvenliğini ekler.

### Hızlı başlangıç

Kopya almadan tek satırla çalıştır:

```bash
npx archstudio --idea "Postgres, Redis events, React storefront" --demo --extract out/package
```

CLI'yı bir kez global kurmak için:

```bash
npm i -g archstudio
archstudio --idea "Postgres, Redis events, React storefront" --demo --extract out/package
```

npm'de yayında: [`archstudio`](https://www.npmjs.com/package/archstudio) — sürüm, üstteki
npm rozetinde ve `npx archstudio --version` çıktısında `package.json` ile aynıdır;
`npx archstudio` en son yayını çalıştırır.

`archstudio`, `packages/cli` içindeki pakettir; `pnpm build:cli` yayınlanan paketi derler,
`pnpm check:npx` gerçek `archstudio` komutunu çalıştırır. Temiz bir kopyada:

```bash
git clone https://github.com/furkanarslangray-design/architect-studio.git && cd architect-studio && pnpm install
pnpm generate -- --idea "Postgres, Redis events, React storefront" --demo --extract out/package
pnpm mcp                # aynı boru hattı, stdio üzerinden dört MCP aracı
pnpm dev                # nx run app:dev → tuval: http://127.0.0.1:3000/canvas
```

Demo modu API anahtarı istemez. Node 24.22.1 ve pnpm 12.21.0 [`.nvmrc`](.nvmrc) ile
`devEngines.runtime` içinde sabitlidir; npm yolu ve tüm bayraklar aşağıda.

npm paketi `archstudio`'dur (`packages/cli`, `bin/archstudio.mjs`, `dist/cli.mjs`).
`pnpm build:cli` paket demetini derler, `pnpm check:npx` tarball'ı paketleyip gerçek
`archstudio` komutunu çalıştırır, `npx archstudio --version` paket sürümünü yazar.

### Yapılandırılmış loglar

Sunucu pino ile satır başına tek JSON nesnesi yazar ve `LOG_LEVEL` değerine uyar
(testte `silent`, geliştirmede `debug`, diğerlerinde `info`). Her istek `x-request-id`
başlığını okur ya da üretir, aynı değeri yanıt başlığı olarak döner ve child logger'a
bağlar; gizli alanlar ile `*_KEY` / `*_SECRET` / `*_TOKEN` anahtarları maskelenir ve
logger kapanışta flush edilir. Ayrıntı: [`docs/reference/logging.md`](docs/reference/logging.md).

Logların ötesinde hata izleme için isteğe bağlı `SENTRY_DSN` verilir; sunucu maskelenmiş
olayları (istek kimliği, yol, yöntem, durum, sürüm, ortam) düz `fetch` ile Sentry zarf
API'sine gönderir; değişken yoksa süreçten hiçbir şey çıkmaz. `SENTRY_SAMPLE_RATE`
(0–1, varsayılan 1) gönderilecek olay oranını belirler. Ayrıntı:
[`docs/reference/observability.md`](docs/reference/observability.md).

![Terminal: pnpm architect doctor sapma olmadığını raporlar, ardından pnpm generate 23 dosyalık bir paket üretir; metrikler 18/18, doğrulama ok](docs/assets/terminal-demo.svg)

### Dokümantasyon

| Başlangıç | Ne anlatır |
|---|---|
| [**Doküman sitesi**](https://furkanarslangray-design.github.io/architect-studio/) | aynı sayfalar; arama ve yan menüyle yayınlanır |
| [`docs/getting-started/`](docs/getting-started/README.md) | kurulum, ilk üretim, ilk MCP bağlantısı |
| [Yerel ve barındırılan](docs/getting-started/local-vs-hosted.md) | self-host ile ücretli sürüm arasındaki fark: kimlik, kiracılık, depolama, kotalar |
| [`docs/guides/`](docs/guides/README.md) | fikir → paket, depo → state, sohbetle düzenleme, sandbox |
| [`docs/reference/`](docs/reference/README.md) | uçlar, MCP araçları, `ArchState`, ortam değişkenleri |
| [OpenAPI 3.1 spec](https://furkanarslangray-design.github.io/architect-studio/reference/openapi.yaml) | makine okunur HTTP sözleşmesi; doküman sitesiyle yayınlanır (kaynak: [`docs/reference/openapi.yaml`](docs/reference/openapi.yaml)) |
| [`docs/architecture.md`](docs/architecture.md) | bileşen, istek ve çok kiracılı veri şemaları |
| [`docs/operations/`](docs/operations/README.md) | dağıtım, migration, yedekleme, sağlık |
| [`docs/security/`](docs/security/README.md) | tehdit modeli ve sır yönetimi |
| [`docs/clients/`](docs/clients/README.md) | Claude Code, Claude Desktop, Cursor, VS Code |
| [`docs/plan/`](docs/plan/README.md) | partiler, ilerleme günlüğü, yol haritası, görev playbook'ları, devir özeti ve bilinen konular |
| [`archive/legal/`](archive/legal/README.md) | arşivdeki hukuk metinleri (şu an yayında değil): kullanım koşulları, aydınlatma metni, ön bilgilendirme formu, cayma formu, açık rıza, veri işleme sözleşmesi, alt işleyiciler ve üçüncü taraf lisansları; Türkçe ve İngilizce |
| [`CHANGELOG.md`](CHANGELOG.md) | ne çıktı |

Hukuk metinleri şu an arşivde, yayında değil; ürün oturunca yeniden yazılacak.

Aşağıdaki bölümler uzun rehberdir: boru hattı, CLI, HTTP API, tersine mühendislik,
projeler, sandbox, MCP, yapılandırma, testler ve sorun giderme.

## Mimari

Bileşen şeması, istek yaşam döngüsü ve çok kiracılı veri yolu kendi sayfasında:
[`docs/architecture.md`](docs/architecture.md). Tüm arayüzler tek boru hattını
(`packages/app/src/pipeline.ts`) paylaşır; bu yüzden CLI, HTTP sunucusu ve MCP araçları
aynı girdi için bayt-bayt aynı paketi üretir. Çalışma alanı bağımlılık şeması
[Çalışma alanı yerleşimi](#çalışma-alanı-yerleşimi) altında; canlı grafiği `pnpm nx graph`
çizer.

## Gereksinimler ve kurulum

| Gereksinim | Sürüm | Nerede sabit |
|---|---|---|
| Node.js | **24.22.1** | `.nvmrc`, `package.json` → `devEngines.runtime` |
| Node.js aralığı | `^22.23.4 \|\| ^24.22.1 \|\| >=26.12.1` | `package.json` → `engines.node` |
| pnpm | 12.21.0 | `package.json` → `packageManager`, `pnpm-lock.yaml`, CI (`pnpm/action-setup@v6`) |
| İşletim sistemi | Linux, macOS, Windows | Sandbox sürücüleri isteğe bağlı, otomatik algılanır |

Kök `package.json` `private: true` kalır. Tek satırlık kurulum `packages/cli` içinde
`archstudio` paketi olarak durur (`bin` → `bin/archstudio.mjs`, `dist/cli.mjs` dosyasını
`scripts/build-cli.mjs` üretir); kaynak kopyası referans yol olmayı sürdürür. İki
desteklenen paket yöneticisi yolu vardır.

### pnpm — referans yol

```bash
git clone https://github.com/furkanarslangray-design/architect-studio.git
cd architect-studio
pnpm install            # workspace'i kurar, gerektiğinde sabitlenen Node'u indirir
pnpm exec node -v       # v24.22.1
```

`pnpm`, `pnpm-workspace.yaml` ve `pnpm-lock.yaml` dosyalarını anlayan tek yöneticidir; CI
`pnpm install --frozen-lockfile` çalıştırır. Zorunlu bir nedenin yoksa pnpm kullan.

### npm — mevcut bir kopyayı çalıştırmak için desteklenir

Tüm çalışma ve geliştirme bağımlılıkları **tek kök** `package.json` içindedir;
`packages/*` kendi bağımlılığını bildirmez. Bu düz yerleşim npm'i kullanılabilir kılar:

```bash
git clone https://github.com/furkanarslangray-design/architect-studio.git
cd architect-studio
npm install                       # kökte tek bağımlılık ağacı
npm run --force typecheck         # nx run-many -t typecheck
npm run --force test              # nx run-many -t test
npm run --force dev               # nx run app:dev → http://127.0.0.1:3000
npm run --force architect -- projects list
```

`--force` süs değil, zorunlu: npm 11 `devEngines.runtime` alanını doğrular ve sabitleme
pnpm'e özgü `onFail: "download"` kullanır, bu yüzden düz `npm run <script>` çağrısı
`EBADDEVENGINES` ile durur. `--force` ile script `PATH`'teki `node` altında çalışır — npm
sabitlenen runtime'ı indirmez, REA köprüsü gerekiyorsa önce `nvm use` / `fnm use` çalıştır.
Yukarıdaki komutlar npm 10.9.8 üzerinde `npm install` + `npm run --force typecheck` çıkış
kodu 0 ile doğrulandı.

| pnpm komutu | npm karşılığı |
|---|---|
| `pnpm install` | `npm install` |
| `pnpm dev` / `pnpm start` | `npm run --force dev` / `npm run --force start` |
| `pnpm test` / `pnpm typecheck` | `npm run --force test` / `npm run --force typecheck` |
| `pnpm architect <argüman>` | `npm run --force architect -- <argüman>` |
| `pnpm generate -- <argüman>` | `npm run --force generate -- <argüman>` |
| `pnpm mcp` | `npm run --force mcp` |
| `pnpm nx <hedef>` | `npx nx <hedef>` |

npm yoluyla ilgili notlar:

- Kilit dosyası `pnpm-lock.yaml` olarak kalır. `npm install` bir `package-lock.json`
  yazar; bunu commit etme — depo bir pnpm workspace'idir ve CI pnpm kilidinden kurar.
- npm `devEngines.runtime` alanını zorunlu tutar ama indiremez; bu yüzden yukarıda
  `--force` var. `--force` altında geçerli `node` kullanılır, yani
  `^22.23.4 || ^24.22.1 || >=26.12.1` dışındaki bir sürüm REA köprüsünü sessizce kapatır
  (`rea.engine: "static"`). pnpm'in kullanacağı runtime'ı `pnpm exec node -v` gösterir.
- Yarn ve Bun aynı kök script'leri okur ve `devEngines` indirmesini onlar da uygulamaz;
  devrede olan tek giriş noktaları `tsx` ve `nx` olduğu için davranış npm satırıyla aynıdır.

### Kurulumdan sonra

```bash
pnpm architect init .   # .architect/config.json + istemci MCP dosyaları + AGENTS.md bloğu
cp .env.example .env    # isteğe bağlı: HOST, PORT, ARCHITECT_DB, REVERSE_ROOTS
```

`pnpm architect init .` idempotenttir: ikinci koşu her dosya için `unchanged` raporlar ve
`AGENTS.md` içinde yalnızca kendi `<!-- architect:start --> … <!-- architect:end -->`
bloğunu yeniden yazar.

## Geliştirme komutları

```bash
pnpm dev                # nx run app:dev → http://127.0.0.1:3000
pnpm test               # nx run-many -t test
pnpm typecheck          # nx run-many -t typecheck
pnpm nx graph --host 127.0.0.1 --port 4211   # canlı proje grafiği
```

Demo modu varsayılan olarak açıktır, API anahtarı gerektirmez. Genellikle ilk işe yarayan
komut şudur:

```bash
pnpm generate -- --idea "Postgres, Redis events, React storefront" --demo --extract out/package
```

Sunucu **HTTP API ve MCP stdio** sunar. Tarayıcıda `GET /` `302` ile `/giris` adresine
yönlendirir; API istemcileri `/api/health` ve `/api/version` kullanır. Tüm `/api/*` uçları
çalışır.

## Boru hattı

1. **State.** Doğal dildeki fikir `ideaToState` ile, mevcut JSON `parseStateReport` ile
   (migrasyon dahil), depo ise `repoToState` ile `ArchState`'e dönüşür. İsteğe bağlı web
   araması prompt'u zenginleştirir.
2. **Üretim.** Yalnızca state'ten OpenAPI 3.1 (entity CRUD), Prisma, AsyncAPI 2.6, Mermaid
   diagram, `ARCHITECTURE.md`, `WHITEPAPER.md` ve ADR'ler üretilir.
3. **Doğrulama.** Her artifact deterministik kontrol edilir; onarılabilir hatalar LLM'siz
   düzeltilir, kalanlar raporlanır.
4. **Dilimleme.** İş, `TASKS.md` dizini + kendi kendine yeterli `tasks/T-*.md` paketlerine
   ayrılır (bağımlılık dalgaları ve token bütçeleriyle).
5. **Paketleme.** `metrics.json`, `MANIFEST.md`, `.opencode/agents/*.md` ve artifact'lar
   sabit bellekle akan ZIP'e yazılır; hash sabittir.
6. **Doğrulama (isteğe bağlı).** Paket izole bir sandbox sürücüsünde kontrol edilir.

### Yetenekler

| Yetenek | Özet |
|---|---|
| **Stream ZIP** | Node `Readable` + backpressure; arşiv tek buffer'a alınmaz. 24 MB'lık paket profili testte doğrulanır. |
| **8 dil** | `tr`, `en`, `de`, `es`, `fr`, `pt`, `ja`, `zh`; API hataları ve üretilen dokümanlar seçilen dilde. |
| **Sertleştirilmiş MCP** | Katı girdi şemaları, reverse yol izin listeleri, çıktı kısıtlaması, çağrı başına zaman aşımı ve maskelenmiş hatalar `packages/mcp/src/security.ts` içinde. |
| **REA** | `repoToState`: `package.json`, workspace'ler, Prisma, `docker-compose`, ADR'ler ve bileşen dosyaları; isteğe bağlı `morluto/rea` köprüsü ikili/bundle bulguları ekler. |
| **Multi-Sandbox** | `temp-dir`, `bwrap`, `podman`, `docker`, `firejail`, `systemd-run`; otomatik algılama ve güvenli fallback. |
| **Projeler** | SQLite tabanlı proje, revizyon ve paket geçmişi; WAL sayesinde birden çok süreç yazabilir. |
| **MCP** | `architect_generate`, `architect_preview`, `architect_validate`, `architect_reverse_engineer`. |
| **Web arama** | Tavily/Brave anahtarıyla veya anahtarsız DuckDuckGo fallback'iyle güncel referanslar. |
| **Tuval** | `/canvas` ve `/workspace/{id}/uret`: palet, tuval, inspector, durum çubuğu; Önizleme (`POST /api/preview`), Üret (`POST /api/generate` ardından `POST /api/sandbox`) ve `stdout`, `stderr`, `exitCode`; `402`/`503` bantları. |
| **Kiracı izolasyonu** | Bir hesap kendi projelerine, revizyonlarına, anahtarlarına ve kullanımına sahiptir. Başka hesabın proje kimliği `403 forbidden`, bilinmeyen kimlik `404`. Barındırılan satırlar `user_id` taşır; Postgres satır düzeyi güvenliği `0006_tenant_isolation.sql` migrasyonuyla uygulanır. |
| **Sandbox sınırları** | Varsayılan 30 sn bütçe süreç grubunu birlikte sonlandırır, toplanan çıktı 256 KiB'te durur, `bwrap` `--noroot --caps.drop=all --seccomp` ile çalışır ve API anahtarları alt sürece geçmez. |
| **Nx monorepo** | 13 çalışma alanı projesi, önbellekli `test`/`typecheck`, `nx graph` mimari haritası, yerel `package` generator'ı. |

### Node sürümü ve rea launcher'ı

`rea-agents` launcher'ı kendi `engines` alanında Node **`^22.23.4 || ^24.22.1 ||
>=26.12.1`** ister; bu aralığın dışında REA köprüsü çalışmaz ve `rea.engine` sessizce
`static`'e düşer. Bu yüzden gereksinim depo seviyesinde sabitlendi:

| Yer | Değer |
|---|---|
| `.nvmrc` | `24.22.1` |
| `package.json` → `engines.node` | `^22.23.4 \|\| ^24.22.1 \|\| >=26.12.1` |
| `package.json` → `devEngines.runtime` | `node 24.22.1` |
| `.github/workflows/ci.yml` | `actions/setup-node` → `node-version-file: .nvmrc` |

```bash
pnpm install                # gerekirse sabitlenen runtime'ı da indirir
pnpm exec node -v           # v24.22.1 — script'ler her zaman proje runtime'ını kullanır
```

Sistem `node`'u eski olsa bile `pnpm <script>` 24.22.1 ile çalışır; REA köprüsü makine
genelindeki Node değişmeden çalışır. İkisi de mümkün değilse REA köprüsünü atla
(`useRea` verme, `rea.engine: "static"`) veya `ARCHITECT_REA_BIN=/path/to/rea` ile
desteklenen Node altında çalışan bir launcher göster.

### BYOK

İstemci demo modunu kapatır; API anahtarı, model ve OpenAI-uyumlu base URL istek gövdesinde
(`apiKey`, `model`, `baseUrl`) gönderilir. Anahtar yalnızca o istek için kullanılır; diske
yazılmaz, loglanmaz ve pakete konmaz.

## CLI

```bash
pnpm architect init [dir] [--client cursor|claude|opencode|freebuff|all] [--force]
pnpm architect doctor [dir] [--state <path>] [--json] [--fail-on-drift] [--write]
pnpm architect projects list|show|save|restore [--db <path>]
pnpm generate -- --idea "<metin>" [bayraklar]
```

### `architect init`

Hedef repoyu tek komutla MCP sunucusuna bağlar ve `.architect/config.json` (istemci, MCP
komutu, `reverseRoots`, paket/test çalıştırıcı), `.cursor/mcp.json`, `.mcp.json`,
`opencode.json` ve `AGENTS.md` içindeki kendi bloğunu yazar. Sahibi olmadığı dosyalara
`--force` verilmeden dokunmaz. Freebuff için dosya yazmaz, MCP ekranından ekleme notu düşer.

### `architect doctor`

Kaydedilmiş mimari (`.architect/state.json`) ile deponun bugünkü hâlini karşılaştırır.
Drift türleri: `node`, `edge`, `entity`, `field`, `decision` × `added|removed|updated`.
State dosyası yoksa/bozuksa çıkış **2**, temizse **0**, `--fail-on-drift` ile kayma varsa
**1**. Üretilmiş `openapi.yaml`/`ARCHITECTURE.md` geri ayrıştırılmaz; karşılaştırma
yapısaldır ve rapor bunu not eder. Tipik akış: `doctor --write` → düzenle →
`doctor --fail-on-drift`.

### `architect generate`

```bash
pnpm generate -- --idea "Postgres, Redis events, React storefront" --demo
pnpm generate -- --json examples/architecture.json --out out/package.zip --extract out/package
pnpm generate -- --reverse ../my-project --use-rea --sandbox auto --out out/reverse.zip
pnpm generate -- --idea "..." --demo --locale tr --web-search --search-provider auto
pnpm generate -- --idea "..." --api-key sk-... --model gpt-4o-mini \
  --package-manager npm --test-runner jest
pnpm generate -- --json examples/architecture.json --preview
```

| Bayrak | Anlamı |
|---|---|
| `--idea <metin>` | Doğal dildeki mimari fikri |
| `--json <yol>` | Mevcut `ArchState` dosyasını içe aktarır |
| `--reverse <dizin>` | State'i depodan çıkarır |
| `--use-rea` | Kuruluysa `morluto/rea` köprüsünü kullanır |
| `--out <yol>` | Çıktı ZIP'i (varsayılan `out/agent-package.zip`) |
| `--extract <dizin>` | Paket dosyalarını ayrıca dizine yazar |
| `--preview` | State, görevler, metrikler ve doğrulamayı JSON olarak basar |
| `--demo` | API anahtarı gerektirmeyen deterministik üretim |
| `--api-key`, `--base-url`, `--model` | BYOK ayarları; diske yazılmaz |
| `--package-manager` | Üretilen paket için `pnpm \| npm \| yarn \| bun` (varsayılan `pnpm`) |
| `--test-runner` | `vitest \| jest \| node` (varsayılan `vitest`) |
| `--locale` | `tr \| en \| de \| es \| fr \| pt \| ja \| zh` |
| `--sandbox`, `--sandbox-command` | Doğrulama sürücüsü ve özel komut |
| `--web-search`, `--search-provider` | Üretim öncesi referans araması |
| `--reproducible` | Süre metriğini sıfırlar, böylece hash'ler koşular arası aynı olur |

`--package-manager npm` **üretilen** paket için önemlidir: görev paketleri pnpm yerine
`npm install` / `npm test` komutlarını gösterir. Değer hedefe göre belgelenir, böylece alt
ajan yöneticileri karıştırmaz.

## HTTP API

| Yöntem | Yol | Açıklama |
|---|---|---|
| GET | `/` | Tarayıcılar için `/giris` adresine `302`; API istemcileri `/api/health` ve `/api/version` kullanır |
| GET | `/api/health` | `{ ok, version }` |
| GET | `/api/version` | Sürüm, tokenizer ve diller |
| GET | `/api/docs` | API referans sayfası (HTML); [OpenAPI 3.1 spec](https://furkanarslangray-design.github.io/architect-studio/reference/openapi.yaml) ([kaynak](docs/reference/openapi.yaml)) ile aynı yol tablosundan üretilir |
| GET | `/giris` | Giriş ve kayıt ekranı |
| GET | `/workspace` | Workspace listesi (kartlar, oluştur, yeniden adlandır, sil) |
| GET | `/canvas`, `/workspace/{id}`, `/workspace/{id}/uret` | Tuval, workspace tuvali ve üretim ekranı (tek HTML belgesi, derleme adımı yok) |
| GET | `/hesap/plan`, `/hesap/ayarlar` | Plan/kota ve ayarlar (profil, API anahtarları, oturumlar) ekranları |
| GET | `/api/i18n?locale=tr` | Mesaj kataloğu |
| GET | `/api/sandboxes` | Algılanan sandbox sürücüleri |
| POST | `/api/preview` | State + diyagram + dosyalar + görevler + metrikler + doğrulama |
| POST | `/api/generate` | ZIP (`application/zip`, `Content-Length` akıştan ölçülür) |
| GET | `/api/rea` | `rea` / `rea-agents` algılama sonucu |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | Hesap ve oturum (`Set-Cookie`, yazmalarda CSRF belirteci) |
| POST | `/api/guest/session` | Misafir tuvali için imzalı çerez (`/canvas` girişsiz açılır; misafir çalışması tarayıcıda kalır, kaydedilmez) |
| GET | `/api/me` | Hesap, plan, deneme ve kotalar (`{user, trial, quotas}`) |
| GET | `/api/quota` | Plan, kalan aylık kota, krediler, sıfırlama tarihi ve günlük/haftalık kullanım |
| GET | `/api/settings/profile`, `PATCH /api/settings/profile` | Hesap adı ve e-postasını oku veya güncelle |
| GET | `/api/settings/sessions`, `DELETE /api/settings/sessions/{id}`, `POST /api/settings/sessions/revoke-others` | Oturumları listele; birini veya diğerlerinin tümünü sonlandır |
| POST | `/api/trial` | Denemeyi başlatır (`201`, `409 device_used`) |
| POST | `/api/billing/checkout` | `{checkoutUrl}`; ödeme kapalıyken `503 billing_disabled` |
| POST | `/api/webhooks/polar` | Polar webhook'u; imza süreç içinde doğrulanır |
| GET/POST | `/api/keys`, `DELETE /api/keys/{id}` | `arch_live_*` API anahtarları: bir kez düz belirteçle oluştur, önekle listele, iptal et |
| POST | `/api/chat` | `{ state, message }` → güncel state, diyagram, dosyalar, değişiklikler |
| POST | `/api/reverse` | `{ path, useRea? }` → `ArchState`, bulgular, özet, REA raporu |
| POST | `/api/reverse/jobs` | `/api/reverse` ile aynı gövde; `202 { jobId, status, events }` |
| GET | `/api/reverse/jobs` | Saklanan işler (`{ jobs: [{ id, state, createdAt, events }] }`) |
| GET | `/api/reverse/jobs/{id}` | İş durumu ve tüm olay geçmişi |
| GET | `/api/reverse/jobs/{id}/events` | `text/event-stream`: `scan → rea → merge → validate → done\|error` |
| GET | `/api/workspaces` | Revizyon sayılarıyla workspace listesi (`{ workspaces, count, empty, mode }`) |
| POST | `/api/workspaces` | `{ name }` → `201 { workspace }` |
| GET/PATCH/DELETE | `/api/workspaces/{id}` | Bir workspace'i oku, yeniden adlandır veya sil (silme revizyon/paketleri de siler) |
| GET | `/api/projects` | Projeler ve revizyon sayıları (`mode: file\|memory\|postgres`); uyumluluk takma adı |
| POST | `/api/projects` | `{ name }` → `201 { project }` |
| GET | `/api/projects/{id}` | Proje, revizyon geçmişi ve paket sayısı |
| GET | `/api/projects/{id}/canvas` | Güncel tuval durumu, son sürüm kimliği, revizyonlar ve paket sayısı |
| PUT | `/api/projects/{id}/canvas` | `{ state, version, message?, source? }` → `201 { revision, version, revisionId }`; bayat sürümde `409 version_conflict` |
| POST | `/api/projects/{id}/drift` | `{ path, state? }` → `{ drift, merged, code }`: tuval ↔ kod farkı (yalnız tuval, yalnız kod, değişen) ve birleşik state; hiç yazmaz |
| POST | `/api/projects/{id}/revisions` | `{ state, message? }` → `201 { revision }` |
| GET | `/api/projects/{id}/revisions` | Revizyon geçmişi, yeniden eskiye (state yok) |
| POST | `/api/projects/{id}/restore/{revisionId}` | Revizyonu yeni bir revizyon olarak geri yükler |
| POST | `/api/sandbox` | Paketi seçilen sandbox'ta doğrular |

Ortak gövde alanları: `idea` **veya** `state`, `demo`, `apiKey`, `baseUrl`, `model`,
`packageManager`, `testRunner`, `locale`, `sandbox`, `webSearch`. Gövde 256 KB ile
sınırlıdır; yazma uçları IP başına dakikalık bütçeyle korunur (`RATE_LIMIT_PER_MIN`,
varsayılan 120). Verilen `baseUrl` 80/443 portunda, kimlik bilgisi olmayan bir http(s)
adresi olmalıdır; model ağ geçidi özel/loopback adresleri (DNS cevapları dahil),
yönlendirmeleri ve aşırı büyük yanıtları reddeder. `LLM_ALLOWED_HOSTS` host'ları daraltır;
`LLM_ALLOW_PRIVATE_NETWORK=1` yerel model için tek kaçıştır (bkz. Yapılandırma).

| Kod | Anlamı |
|---|---|
| `400` | Geçersiz girdi, state, yol veya sandbox (`path_not_allowed`, `invalid_name` dahil) |
| `401` | Oturum veya anahtar yok, ya da `invalid_credentials` |
| `402` | `payment_required` — kota doldu ya da plan gerekli (gövdede `upgrade`) |
| `403` | `reverse_disabled` — ağa açık bağlanmada sınırsız reverse; başka hesabın projesinde `forbidden`; oturum yazmasında belirteç yoksa `csrf_failed`; OAuth belirteci `architect:write` kapsamına sahip değilse `insufficient_scope` |
| `404` | Bilinmeyen uç, proje/workspace, revizyon, anahtar, oturum veya profil ya da başka hesabın reverse işi |
| `409` | Bayat tuval sürümünde `version_conflict`, `email_taken` veya deneme zaten alınmışsa |
| `413` | Gövde çok büyük |
| `429` | Rate limit, `reverse_busy` kuyruk zaman aşımı veya kullanıcının çalışan iş sınırı |
| `502` | LLM sağlayıcı hatası |
| `504` | `reverse_timeout` |

### State migrasyon uyarıları

Eski state'ler `parseStateReport` ile yükseltilir; uyarılar kaybolmaz: `/api/preview`,
`/api/chat` ve `/api/sandbox` bunları `stateWarnings` içinde, `/api/generate`
`X-State-Warnings` başlığında döner (ZIP aktığı için JSON gövde yoktur), CLI ise
`State migration: …` satırını stderr'e yazar; böylece `--preview` JSON'u stdout'ta makine
tarafından okunabilir kalır.

### Sohbetle mimari

Mimari sohbet (`POST /api/chat`) doğal dil komutlarını (`Redis önbelleği ekle`, `Order
entity'sine status alanı ekle`, `microservice'lere böl`) `ArchState` üzerine deterministik
olarak uygular; BYOK modunda LLM devralır ve hata durumunda deterministik motora düşer.
Alan ekleme yalnız açık bir alan ifadesi, tipli bir tanımlayıcı veya camelCase/snake_case
bir tanımlayıcıda tetiklenir — yalnızca "add" içeren bir cümle alan sayılmaz. Mikroservis
bölme yalnız `microservice(s)` veya servis sözcüğü + `split|böl|ayır` ile çalışır.

## Tersine mühendislik (REA)

```mermaid
flowchart LR
    R["Depo yolu"] --> W["Tek yürüyüş<br/>envanter + hash"]
    W --> K{"İçerik-hash önbelleği?"}
    K -- var --> H["önbellek ArchState<br/>cacheHit: true"]
    K -- yok --> P["Manifestler · Prisma · Compose · ADR · .env.example · Dockerfile"]
    P --> B{"rea kurulu mu?"}
    B -- evet --> E["rea analyze-javascript-application<br/>54 KB filtrelenmiş çıktı"]
    B -- hayır --> S["Yerleşik analizör<br/>imzalar · asar · endpoint"]
    E --> M["mergeReaFindings"]
    S --> M
    M --> V["validateState"]
    V --> O["ArchState + bulgular + rea.engine"]
```

`repoToState(root)` şunları tarar: kök/workspace `package.json` (framework, veritabanı,
kuyruk, dış servisler), `prisma/schema.prisma` (entity, alan, primary/unique, ilişki),
`docker-compose.y(a)ml`/`compose.y(a)ml` (servis, veritabanı, kuyruk), `docs/adr/**`,
`adr/**`, `decisions/**` (ADR kararları) ve `src/app|pages|components` (framework yoksa UI
düğümü). `node_modules`, `.git`, `dist`, `build`, `out`, `coverage`, `vendor`, `target` ve
512 KB üstü dosyalar atlanır.

### morluto/rea köprüsü

- `rea` veya `rea-agents` PATH'te varsa `rea analyze-javascript-application <path> --json`
  çalıştırılır; stdout 54 KB'lık `--filter-output` projeksiyonundan geçer (tam zarf
  ~34 MB) ve `normalized_result` dokümanı bulgulara çevrilir.
- Kurulu değilse yerleşik analizör devreye girer: dosya imzaları (ELF/PE/Mach-O/WASM/
  SQLite), Electron `.asar` başlığı, minified bundle imzaları, `.env.example` anahtar
  adları (değerler okunmaz), Dockerfile tabanı ve dış endpoint'ler. Bulgular aynı `evidence`
  şemasındadır.
- `ARCHITECT_REA_BIN=/path/to/rea` belirli bir kurulumu gösterir.
- REA büyük ağaçlarda yavaştır: iki dosyalık fixture ~6,5 sn (`rea` motoru, 6.10.1); bu depo
  (153 dosya) 5 dakikalık bütçeyi aştı. Büyük hedeflerde `maxFiles`/`maxDepth` küçük tut;
  köprü `REVERSE_TIMEOUT_MS` değerini `rea` alt sürecine geçirir.
- Yanıt `rea.engine` (`rea` | `rea-agents` | `static`), `rea.findings`,
  `rea.scannedArtifacts` ve `rea.warnings` taşır.

### Artımlı reverse (içerik-hash önbelleği)

`repoToStateCached` sonucu dosya envanterinin (yol, boyut, mtime) + analizörün okuduğu
dosyaların SHA-256 içeriğinin (manifestler, Prisma, Compose, ADR, `.env.example`,
Dockerfile; ≤64 KB) + sonucu etkileyen seçeneklerin hash'iyle anahtarlar. İsabet durumunda
sonuç `.architect/cache/reverse/<key>.json` dosyasından okunur; parse, merge, doğrulama ve
`rea` alt süreci atlanır, yanıtta `cacheHit: true` döner. `cache: false` önbelleği atlar,
`ARCHITECT_CACHE_DIR` dizini değiştirir, `REVERSE_CACHE=0` kapatır; TTL 24 saattir.

Ölçüm (bu makine, `tsx`): 391 dosyalık fixture cold **104,9 ms** → warm medyan
**16,3 ms** = 6,4x; bu depo (125 dosya) 60,3 ms → 9,5 ms = 6,3x. CPU/RAM optimizasyonu
sonrası soğuk **110,5 → 52,9 ms**, sıcak **18,7 → 5,8 ms**, sıcak yolda dosya okuması
**12 → 0**.

### İlerleme akışı (SSE)

`POST /api/reverse/jobs` gövdesi `/api/reverse` ile aynıdır ve `202 { jobId, status,
events }` döner. `GET /api/reverse/jobs/<id>/events` `text/event-stream` olarak
`scan → rea → merge → validate → done|error` akıtır; `done` olayının `payload` alanı tam
`/api/reverse` yanıtıdır. Biten işler 5 dakika saklanır (en fazla 50). Her iş onu oluşturan
kullanıcıya aittir: liste, durum ve olaylar başka hesap için 404 döner, bir kullanıcı aynı
anda en fazla 3 iş çalıştırır (429 `reverse_busy`), çalışan iş asla prune edilmez; aynı
kuyruk ve güvenlik sınırları geçerlidir. SSE yeniden bağlantısı son görülen olaydan sonra
`?after=<seq>` veya standart `Last-Event-ID` başlığıyla devam eder; hiçbir olay iki kez
tekrarlanmaz (Postgres dağıtımlarında `0011_jobs.sql` kalıcı `reverse_jobs` kuyruk
şemasını da ekler).

## Proje ve revizyonlar (SQLite)

`packages/app/src/store.ts` projeleri, revizyonları ve üretilen paketleri saklar; bir oturum
kaldığı yerden açılabilir. `better-sqlite3` yerine yerleşik `node:sqlite` (`DatabaseSync`)
kullanılır: yeni bağımlılık ve native derleme yok, sabitlenen Node aralığı modülü zaten
içerir.

```mermaid
erDiagram
    PROJECTS ||--o{ REVISIONS : "en yeni 50"
    PROJECTS ||--o{ PACKAGES : "kaydeder"
    REVISIONS ||--o{ PACKAGES : "isteğe bağlı kaynak"

    PROJECTS {
        string id PK
        string name
        string created_at
    }
    REVISIONS {
        string id PK
        string project_id FK
        string state_json
        string message
        string source
        string created_at
    }
    PACKAGES {
        string id PK
        string project_id FK
        string revision_id FK
        string sha256
        number bytes
        string created_at
    }
```

```mermaid
flowchart LR
    A["CLI / ikinci sunucu / test worker"] -->|yazar| W[("WAL günlüğü")]
    B["server.ts okur"] -->|hiç bloklanmaz| W
    W -->|busy_timeout 5000 ms| C["SQLite busy handler<br/>bekler, sonra hata verir"]
```

- `ARCHITECT_DB=/yol/architect.db` dosyayı açar; `pnpm start` / `pnpm dev` varsayılan olarak
  `.architect/architect.db` kullanır. Değişken yoksa (kütüphane ve testler) depo bellekte
  kalır ve `GET /api/projects` `mode: "memory"` döner.
- Açılamayan bir yol istekleri düşürmek yerine belleğe düşer.
- `POST /api/generate` gövdesinde `projectId` (isteğe bağlı `revisionId`) varsa ZIP'in
  `sha256` ve bayt boyutu projeye kaydedilir.
- **Eşzamanlı yazıcılar:** veritabanı `journal_mode = WAL`, `synchronous = NORMAL`,
  `busy_timeout = 5000` ile açılır. Bekleme SQLite'ın kendi busy handler'ına bırakılır —
  JavaScript tarafında retry döngüsü yoktur, yani kilit çakışmasının tek bir bakılacak yeri
  vardır. Bir test aynı dosyaya onar revizyon ekleyen iki worker süreci başlatır ve yirmisini
  de bekler.
- `projects` CLI:

```bash
pnpm architect projects list
pnpm architect projects show <projectId>
pnpm architect projects save <projectId> state.json --message "db ekle"
pnpm architect projects restore <projectId> <revisionId>
pnpm architect projects list --db /tmp/baska.sqlite   # ARCHITECT_DB'yi geçersiz kılar
```

`save` yeni revizyon kimliğini, `restore` geri yüklenen state JSON'unu, `list`
`id<TAB>revizyonSayısı<TAB>ad` biçimini yazar. Çıkış kodları `doctor` ile aynıdır: `0`
başarı, `1` kullanım hatası, `2` eksik/geçersiz girdi.

## Sandbox sürücüleri

`packages/sandbox` modüler bir `SandboxDriver` arayüzü sunar. Her sürücü komutu izole bir
geçici çalışma dizininde, yalnızca güvenli ortam değişkenleriyle (`PATH`, `LANG`, `HOME`,
`TMPDIR`; API anahtarları geçmez) çalıştırır. Komutlar `spawn(file, args, { shell: false })`
ile çalışır, yani argümandaki metakarakterler kabuğa gitmez.

```mermaid
flowchart TD
    S["verifyPackage(paket, { sandbox })"] --> T{"sürücü açıkça seçildi mi?"}
    T -- evet --> D{"kurulu mu?"}
    D -- evet --> RUN["izole cwd'de çalıştır"]
    D -- hayır --> F{"fallback?"}
    F -- evet --> TD["temp-dir"]
    F -- hayır --> ERR["çağırana net hata"]
    T -- hayır --> AUTO["auto: bwrap → podman → docker → firejail → systemd-run → temp-dir"]
    AUTO --> RUN
    TD --> RUN
```

| Tür | İzolasyon | Gereksinim |
|---|---|---|
| `temp-dir` | Dizin + kısıtlı env | Her zaman kullanılabilir |
| `bwrap` | Linux namespace | Bubblewrap |
| `podman` | Rootless konteyner | Podman + `node:22-alpine` imajı |
| `docker` | Konteyner | Docker + imaj |
| `firejail` | Süreç jail'i | Firejail |
| `systemd-run` | Geçici systemd scope | systemd kullanıcı oturumu |

CLI `--sandbox <tür>` / `--sandbox-command <cmd>`, API `POST /api/sandbox` ve MCP
`architect_validate` aracı aynı sürücüleri kullanır. `GET /api/sandboxes` kurulu motorları ve
sürümlerini listeler. Sürüm sorgusu bir sağlık kontrolüdür: 2 sn ile sınırlıdır ve zaman
aşımında tüm süreç ağacı (POSIX süreç grubu) öldürülür; kurulu ama asılan bir ikili isteği
veya test koşusunu bekletmek yerine kendini kullanılamaz olarak bildirir.

## MCP sunucusu

```bash
pnpm mcp
```

```mermaid
sequenceDiagram
    participant A as Kodlama ajanı / tarayıcı
    participant M as pnpm mcp (tsx)
    A->>M: initialize
    M-->>A: serverInfo (2.10.0), capabilities
    A->>M: tools/list
    M-->>A: architect_generate, architect_preview,<br/>architect_validate, architect_reverse_engineer
    A->>M: tools/call architect_generate
    M-->>A: paket özeti + yollar
```

Dört araç stdio üzerinden sunulur. `pnpm mcp` sunucuyu doğrudan `tsx` ile başlatır; ek
build adımı yoktur ve bir test gerçek `initialize` + `tools/list` el sıkışmasını `pnpm mcp`
üzerinden yapar. Claude Code, Cursor, OpenCode ve Freebuff yapılandırma örnekleri:
[`docs/reference/mcp.md`](docs/reference/mcp.md) ve [`docs/clients/`](docs/clients/README.md).

Araç girdileri katı zod şemalarıyla doğrulanır; reverse yolları `REVERSE_ROOTS` (varsayılan:
çalışma dizini) içinde olmalıdır, yasak dizinler reddedilir, çıktı yolları çalışma dizini
veya geçici dizin altında kalır, çağrılar zaman aşımına uğrar ve hatalar maskelenmiş
mesajlarla döner (`packages/mcp/src/security.ts`).

## Web araması

`ideaToState`'ten önce isteğe bağlı bir arama katmanı çalışır. Sağlayıcı `auto` iken
`TAVILY_API_KEY` veya `BRAVE_API_KEY` varsa o servis, yoksa anahtarsız DuckDuckGo
instant-answer API'si kullanılır. Sonuçlar 4.000 karakterle sınırlı bir bağlam bloğu olarak
prompt'a eklenir. CLI `--web-search --search-provider <auto|tavily|brave|duckduckgo>`, API
gövdesinde `webSearch: true`.

## Dil desteği (i18n)

Tek kaynak `packages/core/src/i18n/locales/en.ts`; diğer diller `MessageKey` parity'siyle
derlenir. `Accept-Language` başlığı, gövdedeki `locale` alanı ve CLI `--locale` aynı
kataloğu kullanır. Eksik çeviri İngilizceye düşer, placeholder'lar korunur.

## Çalışma alanı yerleşimi

```mermaid
flowchart LR
    app["app<br/>pipeline · server · CLI"]
    mcp["mcp<br/>stdio araçları"]
    packager["packager<br/>ZIP · metrik"]
    validators["validators<br/>kontrol · self-heal"]
    generators["generators<br/>sözleşme · doküman"]
    core["core<br/>state · i18n · token"]
    reverse["reverse<br/>repoToState · REA"]
    sandbox["sandbox<br/>sürücüler"]
    nxplugin["nx-plugin<br/>generator"]
    billing["billing<br/>plan · kota"]
    db["db<br/>Postgres · kiracı"]
    cloud["cloud<br/>S3 / R2"]

    app --> billing
    app --> db
    app --> cloud
    app --> core
    app --> packager
    app --> reverse
    app --> sandbox
    app --> generators
    app --> validators
    mcp --> core
    mcp --> packager
    mcp --> reverse
    packager --> core
    packager --> generators
    packager --> validators
    generators --> core
    validators --> core
    reverse --> core
```

| Proje | Rol |
|---|---|
| `core` | state, diff, i18n, tokenizer, metrikler, task packet |
| `generators` | OpenAPI / Prisma / AsyncAPI / Mermaid / doküman üreticileri |
| `validators` | deterministik doğrulama + self-heal |
| `packager` | stream ZIP, metrikler, manifest, OpenCode ajanları |
| `app` | pipeline, sohbet, web arama, HTTP sunucusu, CLI |
| `reverse` | `repoToState` + morluto/rea köprüsü |
| `sandbox` | çoklu sandbox sürücüleri |
| `mcp` | MCP araçları + stdio sunucusu |
| `billing` | beş plan, kota ve hak ediş, deneme, Polar webhook'ları |
| `db` | Drizzle şeması, Postgres depoları, kiracı satırları, `arch_live_*` anahtarları |
| `cloud` | presigned indirmeli S3 / R2 nesne deposu |
| `cli` | yayınlanan `archstudio` paketi (`bin/archstudio.mjs`) |
| `test-utils` | testlerin paylaştığı fixture ve yardımcılar |
| `nx-plugin` | yerel Nx generator'ları |

```bash
pnpm test                      # nx run-many -t test (önbellekli)
pnpm typecheck                 # nx run-many -t typecheck
pnpm build                     # typecheck + test
pnpm affected                  # nx affected -t typecheck test (defaultBase: main)
pnpm nx graph --host 127.0.0.1 --port 4211   # canlı proje grafiği
pnpm nx graph --file=graph.html              # statik grafik çıktısı
pnpm nx show projects          # proje listesi
pnpm nx run app:dev            # tek proje hedefi
```

`nx.json` içinde `useDaemonProcess: false`, `analytics: false` ve `test`/`typecheck`
hedefleri için `cache: true` ayarlıdır; görev çıktıları `.nx/` altında tutulur ve git'e
girmez. Paketler birbirini göreli yolla import ettiği için Nx bağımlılık kenarlarını
kendiliğinden çıkarmaz; gerçek bağımlılıklar `project.json` içindeki
`implicitDependencies` alanında bildirilir ve yukarıdaki şema bunları yansıtır.

### Yerel Nx generator'ı

`packages/nx-plugin`, `@architect-studio/workspace-plugin` adıyla bir Nx plugin'idir ve yeni
kütüphane paketini depo kurallarıyla üretir:

```bash
pnpm nx g @architect-studio/workspace-plugin:package order-flow \
  --description="Order flow orchestration"
pnpm nx g @architect-studio/workspace-plugin:package order-flow --dry-run  # dosya yazmaz
```

Üretilen dosyalar: `packages/<ad>/project.json`, `packages/<ad>/tsconfig.json`,
`packages/<ad>/src/index.ts`, `packages/<ad>/tests/<ad>.test.ts`. Geçersiz ad (kebab-case
değil) ve var olan paket adı reddedilir.

## Yapılandırma

| Değişken | Varsayılan | Amaç |
|---|---|---|
| `HOST` | `127.0.0.1` | Bağlanma adresi; ağa açık bağlanma + boş `REVERSE_ROOTS` uyarır ve reverse'i kapatır |
| `PORT` | `3000` | HTTP portu |
| `DATABASE_URL` | yok | Migration ve rol kurulumu için sahip Postgres bağlantısı; `APP_DATABASE_URL` ile Postgres modunu açar |
| `APP_DATABASE_URL` | yok | Uygulama rolü (`architect_app`) bağlantısı; `DATABASE_URL` varsa zorunlu; projeler, oturumlar, rate limit, faturalama ve reverse işlerini instance'lar arasında paylaşır |
| `SESSION_SECRET` | süreç başına rastgele | Oturum ve misafir çerezini imzalar; her instance'a aynı değeri verin |
| `ARCHITECT_DB` | yok (bellek) / `pnpm dev`·`pnpm start` için `.architect/architect.db` | Projeler ve revizyonlar için SQLite dosyası |
| `ARCHITECT_CACHE_DIR` | `.architect/cache` | Reverse önbellek dizini |
| `REVERSE_CACHE` | açık | `0` reverse önbelleğini kapatır |
| `REVERSE_ROOTS` | boş | `/api/reverse` için iki nokta ayrımlı izin listesi |
| `REVERSE_CONCURRENCY` | `2` | Paralel reverse işi; fazlası FIFO kuyruğa girer |
| `REVERSE_QUEUE_TIMEOUT_MS` | `30000` | Kuyruk bütçesi; aşımda `429 reverse_busy` |
| `REVERSE_TIMEOUT_MS` | `120000` | İş bütçesi; aşımda `504 reverse_timeout`, `rea`'ya da geçer |
| `RATE_LIMIT_PER_MIN` | `120` | IP başına yazma bütçesi |
| `RATE_LIMIT_EXPENSIVE_PER_MIN` | `20` | Sohbet, üretim, önizleme, sandbox ve reverse için daha sıkı bütçe |
| `LLM_ALLOWED_HOSTS` | **üretimde zorunlu**; diğer ortamlarda yoksa herkese açık hostlar | BYOK model `baseUrl` için virgülle ayrılmış host izin listesi |
| `LLM_ALLOW_PRIVATE_NETWORK` | yok | `1` loopback/özel adreste yerel modele izin verir (tek kaçış) |
| `TRUST_PROXY` | yok | Ters proxy arkasında `X-Forwarded-For`'a güvenir (`1`) |
| `TRUST_PROXY_HOPS` | `1` | `X-Forwarded-For` içinde sağdan sayılan güvenilen proxy atlaması |
| `PUBLIC_ORIGIN` | issuer veya canlı site | Giden postadaki bağlantıların taban adresi (Host başlığı asla) |
| `ARCHITECT_ALLOW_EPHEMERAL_STATE` | yok | `NODE_ENV=production` altında bellek içi duruma izin verir (`1`) |
| `ARCHITECT_REA_BIN` | otomatik | Açık `rea` launcher yolu |
| `TAVILY_API_KEY`, `BRAVE_API_KEY` | yok | Web arama sağlayıcıları (`auto` DuckDuckGo'ya düşer) |
| `REPRODUCIBLE` | yok | `1` süre metriğini sıfırlar, hash sabitlenir |
| `UPDATE_CORPUS` | yok | `1` paketleyici altın anlık görüntüsünü testte tazeler |
| `SENTRY_DSN` | yok | İsteğe bağlı Sentry envelope uç noktası; yoksa ağ isteği yapılmaz |
| `SENTRY_SAMPLE_RATE` | `1` | 0–1 arası hata olayı örnekleme oranı; geçersiz değer 1 sayılır |

### Birden fazla instance ve `WEB_CONCURRENCY`

Sunucu `WEB_CONCURRENCY` değerini okumaz ve worker süreci çatallamaz: bir Node süreci bir
instance'dır. İki Render instance'ı (veya kümeli bir çalıştırıcıda `WEB_CONCURRENCY>1`)
durumu ancak her instance aynı Postgres'i kullanırsa paylaşır:

- **Paylaşılan durum için gerekli:** `DATABASE_URL` + `APP_DATABASE_URL` (projeler,
kullanıcılar, oturumlar, API anahtarları, OAuth token'ları, faturalama,
`rate_limit_hits` dakika sayaçları ve `reverse_jobs` kuyruğu), aynı `SESSION_SECRET`
(çerez ve CSRF doğrulaması), aynı `S3_*` kovası (hosted indirmeler) ve aynı OAuth/mail
değişkenleri.
- **Paylaşımlı Postgres modu:** rate limit'ler `rate_limit_hits` tablosunda sabit dakika
penceresiyle sayılır; biten pencereler ve süresi dolan oturumlar 5 dakikada bir
temizlenir. Reverse worker'ları satırları `FOR UPDATE SKIP LOCKED` ile alır, lease'i
kalp atışıyla yeniler ve çökme sonrası süresi dolan lease'i geri alır.
`REVERSE_CONCURRENCY` instance başınadır; kullanıcı başına etkin iş sınırı (3) paylaşılan
kuyruktan okunur.
- **SQLite (`ARCHITECT_DB`) veya bellek modu:** yalnız tek instance. Rate limit, oturumlar
ve reverse işleri süreçte kalır; `WEB_CONCURRENCY>1` ya da ikinci instance her sürece ayrı
limit verir ve kuyruktaki işleri kaybeder. `WEB_CONCURRENCY=1` (varsayılan) ve tek
instance kullanın. Ayrıntı: [`docs/operations/runbook.md`](docs/operations/runbook.md).

### `/api/reverse` güvenlik sınırları

```mermaid
flowchart TD
    Q["POST /api/reverse { path }"] --> H{"HOST loopback'te mi?"}
    H -- hayır --> R0{"REVERSE_ROOTS boş mu?"}
    R0 -- evet --> X["403 reverse_disabled"]
    R0 -- hayır --> P
    H -- evet --> P["resolve + realpath"]
    P --> A{"izinli kökün içinde mi?<br/>(boş liste = her yol)"}
    A -- hayır --> X4["400 path_not_allowed"]
    A -- evet --> C{"eşzamanlılık slotu boş mu?"}
    C -- hayır --> Q1["REVERSE_QUEUE_TIMEOUT_MS'e kadar kuyruk"] --> C
    C -- evet --> J["işi çalıştır (REVERSE_TIMEOUT_MS)"] --> OK["200 ArchState"]
```

Yol çözümlemesi `path.resolve` + `fs.realpath` ile yapılır: `..` segmentleri normalize
edilir, sembolik bağlantılar çözüldükten sonra karşılaştırılır, yani izinli kök içindeki bir
symlink dışarıyı gösteriyorsa reddedilir. Reddedilen yolların çözümlenmiş hâli istemciye
döndürülmez. `REVERSE_ROOTS` boş bırakılırsa yerel kullanım geriye uyumludur, ama `HOST`
loopback dışına alındığında bu kombinasyon kapanır: kimlik doğrulaması olmayan bir uç dosya
sistemini sınırsız okumamalıdır.

## Deterministik paket

ZIP girdileri sabit zaman damgası (`1980-01-01T00:00:00Z`), sabit sıralama ve `0o644` modu
ile yazılır; `zip.sha256` arşiv baytlarından hesaplanır ve `X-Package-SHA256` başlığında
döner. `metrics.json` içindeki süre metriği `REPRODUCIBLE=1` (veya `--reproducible`) ile
sıfırlanır, böylece iki koşu aynı hash'i verir:

```bash
pnpm architect --json state.json --out paket.zip --reproducible
pnpm architect --reverse . --out paket.zip --reproducible
```

## Güvenlik duruşu

```mermaid
flowchart LR
    subgraph Güvenilen
        L["Yerel operatör<br/>127.0.0.1 üzerinde CLI + API"]
    end
    subgraph Sınırlı
        RR["/api/reverse<br/>kök · kuyruk · zaman aşımı"]
        SB["sandbox<br/>geçici cwd · güvenli env · yalnız argv"]
        RL["yazma uçları<br/>IP bütçesi · 256 KB gövde"]
    end
    subgraph Güvenilmeyen
        T["Depo içeriği<br/>LLM çıktısı · arama sonuçları"]
    end
    L --> RL --> RR
    L --> SB
    T --> RR
    T --> SB
```

- **Bağımlılıklar:** `zod@4.6.7` (GHSA-mrhx-c7xc-m3w5 / CVE-2023-54404 için yamalı) ve
  `vitest@5.1.2` (GHSA-82fw-gwwq-j7x9 için yamalı) sabitlendi; ikisi de ilk yamalı sürüm
  çizgisi, `pnpm audit` artık bunları raporlamıyor.
- **Sandbox çalıştırma:** yalnızca `spawn(file, args, { shell: false })`; argümanlar string
  olarak doğrulanır, komut adındaki metakarakterler kabuğa değil argv'ye gider (testle
  doğrulandı).
- **MCP girişi:** `pnpm mcp` stdio sunucusunu doğrudan `tsx` ile başlatır; ek build adımı
  yoktur ve el sıkışma bir testle kapsanır.
- **Model çıkışı korunur:** BYOK `baseUrl` tek ağ geçidinde (`packages/core/src/prompt.ts`)
  denetlenir: loopback, RFC1918, link-local, CGNAT, IPv6 ULA ve IPv4-mapped hedefler DNS
  kontrolünden sonra reddedilir, yönlendirme hatadır, yalnız 80/443 portu kabul edilir ve
  yanıt gövdesi sınırlıdır. `LLM_ALLOWED_HOSTS` host'ları daraltır;
  `LLM_ALLOW_PRIVATE_NETWORK=1` yerel model için tek kaçıştır.
- **Kapsam, sahiplik ve proxy atlaması uygulanır:** OAuth belirteçleri yalnız verilen
  kapsamda çalışır (yazma uçları ve `/mcp` için `architect:write`), reverse işleri yalnız
  sahibine görünür (diğerinde 404), proxy başlıkları `TRUST_PROXY_HOPS` ile sağdan okunur;
  bozuk çerez 500 değil 401 döner.
- **Diske sır yazılmaz:** BYOK anahtarı yalnızca istek gövdesindedir; üretilen pakete sır
  girmez, sandbox alt süreçleri API anahtarlarını devralmaz.

## Testler

```bash
pnpm test        # nx run-many -t test — 133 dosyada 892 test (883 geçti, 9 atlandı)
pnpm typecheck   # nx run-many -t typecheck — 13 proje
pnpm build       # typecheck + test
```

2026-12-30 tarihli tam `pnpm exec vitest run` koşusu 133 test dosyası (130 geçti, 3 atlandı) ve
892 test (883 geçti, 9 atlandı) bildirdi. Postgres ve S3 uyumlu depoyu süren paketler,
`TEST_DATABASE_URL` / `TEST_S3_*` yokken yerelde atlanır; CI bunları koşar.

| Paket | Test dosyası |
|---|---|
| app | 76 |
| core | 16 |
| billing | 8 |
| db | 10 |
| packager | 5 |
| reverse | 6 |
| mcp | 5 |
| validators | 2 |
| cloud | 1 |
| generators | 1 |
| sandbox | 2 |
| test-utils | 1 |

Kapsam: core/state/diff/task-packet, 8 dilli i18n, generator'lar, doğrulayıcılar, packager,
stream ZIP bellek profili, 54 düğümlü stres + fuzz + eşzamanlı indirme, HTTP API, tersine
mühendislik (REA zarfı + sahte CLI), sohbet niyetleri, sandbox sürücüleri, web arama, MCP
araçları ve `projects` CLI. Sözleşme testleri (`packages/app/tests/contract.test.ts`) her
ucu `packages/app/src/contract.ts` şemasına karşı doğrular ve ZIP başlıklarını bağlar.
Güvenlik testleri MCP yol izin listelerini, çıktı kısıtlamasını ve zaman aşımlarını; fuzz
ve eşzamanlılık testleri sohbet motorunu, doğrulayıcıları ve paralel önizlemeleri kapsar.
Store testleri dosya/bellek modlarını ve tek veritabanına yazan iki worker sürecini kapsar.
Her README Mermaid bloğu jsdom altında gerçek renderer ile parse edilir
(`packages/app/tests/readme-diagrams.test.ts`).

### Modül sınırları

Paketler yalnızca genel giriş noktalarından import edilir (`@architect-studio/core`,
`…/generators`, `…/packager`, `…/validators`, `…/reverse`, `…/sandbox`, `…/sandbox/types`):
`tsconfig.base.json` her adı `packages/<pkg>/src/index.ts` dosyasına eşler, `vitest.config.ts`
aynı eşlemeyi testler için yineler. `project.json` dosyalarındaki `implicitDependencies`
kaldırıldı. `packages/app/tests/module-boundaries.test.ts` eslint bağımlılığı olmadan üç
kuralı uygular: derin import (`@architect-studio/core/src/diff`) yasak, paketler arası göreli
import (`../../core/src/…`) yasak ve uygulamalar `type:tooling` paketine bağlanamaz.

### Eval koşum takımı

`pnpm eval` API anahtarı olmadan commit'lenmiş model kayıtlarını oynatır; CI kaliteyi
deterministik ölçer:

```bash
pnpm eval            # examples/evals/recordings/*.json oynat (varsayılan)
pnpm eval --record < cases.json   # BYOK: vakalar stdin'de, kayıtlar stdout'ta
pnpm eval --dir examples/evals
```

`examples/evals/*.json` içindeki her vaka `id`, `idea` ve beklentileri (`minNodes`,
`minEntities`, `minDecisions`) tanımlar. Rapor vaka başına geçti/kaldı, geçerli state oranı,
deterministik motora düşme oranı (kayıt deterministik çıktıyla birebir aynıysa) ve state
başına ortalama token verir. Eksik kayıt atlanmaz, açık hata verir. `--record` vakaları
stdin'den JSON dizisi olarak alır ve satır başına bir `{"id","state"}` kaydını stdout'a
basarlar; kayıtları `recordings/` altına operatör yazar, yani komut kendisi ne vaka dosyası
okur ne de model yanıtını diske kaydeder. Aynı koşu `app:eval` Nx hedefi olarak da var.

Altın korpus: `examples/corpus/*.json` on bir mimari state tutar (tek düğüm, 54 düğüm,
entity'li/entity'siz, her edge protokolü, migrasyonla yükseltilen `version`'sız eski state,
tr/ja/zh başlıklar). `packages/packager/tests/corpus.test.ts` her birini tekrarlanabilir
şekilde paketler ve dosya listesini, her dosyanın SHA-256'sını ve sayısal metrikleri
`packages/packager/tests/__snapshots__/corpus.json` ile karşılaştırır. Bilinçli tazeleme:
`UPDATE_CORPUS=1 pnpm nx run packager:test`; yeni anlık görüntüyü nedeniyle birlikte commit et.

## Docker

```bash
docker build -t architect-studio .
docker run --rm -p 3000:3000 -v "$PWD:/workspace" architect-studio
```

```mermaid
flowchart LR
    Host["Makine :3000"] --> C["konteyner<br/>HOST=0.0.0.0"]
    C -->|REVERSE_ROOTS=/workspace| V["yalnızca bağlanan çalışma alanı"]
    C -. engelli .-> FS["konteyner dosya sistemi"]
```

**İmaj varsayılanları güvenli:** `HOST=0.0.0.0` (yayınlanan porta erişim için) ve
`REVERSE_ROOTS=/workspace`. Yani `/api/reverse` konteynerin tüm dosya sistemini değil,
yalnızca bağlanan çalışma alanını okur; istekte `path: "/workspace/<repo>"` verilir.
`REVERSE_ROOTS`'u boşaltırsan (`-e REVERSE_ROOTS=`) sunucu `HOST` loopback dışında olduğu
için reverse'i `403 reverse_disabled` ile reddeder.

`.env.example` `HOST` satırını **yorumda** tutar, böylece `docker run --env-file
.env.example` konteyneri loopback'e zorlamaz. Farklı adres/port için açıkça geç:
`-e HOST=0.0.0.0 -e PORT=8080`. `/api/health` üzerinden healthcheck tanımlıdır. Sandbox
konteynerleri için Docker/Podman soketi verilmelidir; `temp-dir` ve `bwrap` bunu gerektirmez.

## CI

`.github/workflows/ci.yml`: `.nvmrc` (Node 24.22.1) ile `typecheck`, `test` ve Docker image
build; kurulum `pnpm install --frozen-lockfile` ile yapılır.

## Sürüm politikası

Sürümün **tek kaynağı** `package.json` → `version`'dır. Diğer her şey onun izdüşümüdür ve
README koddan güncellenir, tersi değil:

| Yer | Değer | Kural |
|---|---|---|
| `package.json` → `version` | `2.10.0` | Tek kaynak |
| `packages/app/src/server.ts` → `APP_VERSION` | `2.10.0` | `/api/health`, `/api/version` tarafından sunulur |
| `packages/mcp/src/index.ts` → `MCP_SERVER_VERSION` | `2.10.0` | MCP el sıkışmasında bildirilir |
| Bu README başlığı, rozetler ve [Testler](#testler) tablosu | kodu izler | Bağımsız sürüm numarası yok |
| `packages/*/package.json` | `0.1.0` (`nx-plugin` `0.0.0`) | Özel workspace paketleri; yayınlanmaz, sürüm numarası değildir |

İç paketler bilinçli olarak `0.1.0` kalır: göreli yolla tüketilirler, `private: true`'dır ve
yayınlanmazlar; onları yükseltmek yalnızca eşitlenmesi gereken ikinci bir sürüm ekseni
yaratırdı. Test sayıları, Node ve bağımlılık sürümleri de aynı politikaya uyar: gerçek bir
`pnpm typecheck && pnpm test` koşusundan ve `package.json`/`.nvmrc`'den kopyalanır. Kodla
çeliştiklerinde yanlış olan README'dir — aynı değişiklikte README düzeltilir.

## Sorun giderme

| Belirti | Neden | Çözüm |
|---|---|---|
| `rea` kurulu olduğu hâlde `rea.engine: "static"` | Node `^22.23.4 \|\| ^24.22.1 \|\| >=26.12.1` dışında | `pnpm exec node -v`; script'leri `pnpm` ile çalıştır ki `devEngines.runtime` uygulansın, ya da `nvm use` |
| `GET /api/projects` `mode: "memory"` dönüyor | `ARCHITECT_DB` yok (kütüphane/test varsayılanı) | `pnpm start` kullan veya `ARCHITECT_DB` ver |
| Depo beklenmedik şekilde belleğe düşüyor | Veritabanı yolu yazılabilir değil | Dizin izinlerini kontrol et; açılamayan yol bilinçli olarak belleğe düşer |
| `403 reverse_disabled` | Loopback dışına bağlanma + boş `REVERSE_ROOTS` | `REVERSE_ROOTS` ver veya `127.0.0.1`'e bağlan |
| `429 reverse_busy` | Tüm `REVERSE_CONCURRENCY` slotları dolu ve kuyruk zaman aşımına düştü | Eşzamanlılığı veya kuyruk bütçesini artır |
| `504 reverse_timeout` | Büyük ağaç `REVERSE_TIMEOUT_MS`'i aştı | `maxFiles`/`maxDepth` küçült ya da bütçeyi artır |
| Koşular arası ZIP hash'i farklı | Süre metriği hash'e giriyor | `--reproducible` / `REPRODUCIBLE=1` ekle |
| `pnpm mcp` hemen çıkıyor | stdio istemcisi akışı kapattı veya eski build çağrıldı | `pnpm mcp`'yi doğrudan çalıştır; build gerekmez |
| `npm run <script>` `EBADDEVENGINES` ile düşüyor | npm `devEngines.runtime` alanını doğrular; `onFail: "download"` pnpm'e özgüdür | `npm run --force <script>` kullan ya da sabitlenen runtime için pnpm'e geç |
| `npm install` `package-lock.json` oluşturdu | npm kendi kilit dosyasını her zaman yazar | Commit etme; CI ve sürümler `pnpm-lock.yaml` kullanır |
| Sandbox sürücüsü "not installed" | `bwrap`/`podman`/`docker`/`firejail` yok | `--sandbox temp-dir` kullan veya `fallback` etkinleştir |
| `ExperimentalWarning: SQLite is an experimental feature` | `node:sqlite` çalışma zamanında basar | Beklenen; native bağımlılık gerekmemesinin nedeni bu |

## Bilinçli sınırlar

- **Bir bağımlılık yükseltmesi bilerek açık.** `server.ts` artık yalnız çalışma zamanını
  ve hata zarfını bağlar; uç grupları `packages/app/src/routes/*` (auth, billing, account,
  mcp, docs, static, canvas, reverse, generate) ve `request-build.ts` içindedir.
  `packages/cloud/src/index.ts` içindeki AWS SDK / `@smithy/*` tip uyuşmazlığı gruplu
  Dependabot yükseltmesini (#51) engelliyor. Playwright/axe kontrolleri (`pnpm a11y`)
  yalnız yerelde, CI'da değil. Kalıcı `reverse_jobs` kuyruğu Postgres modunda bağlı;
  bellek modu süreç içi koşucuyu ve tek instance'ı kullanır. Ayrıntı:
  [`docs/plan/audit-deferred.md`](docs/plan/audit-deferred.md).
- **Beyaz etiket kaynaktan derlenir.** `brand/brand.json` ve `scripts/brand.mjs` ad, sayfa
  başlığı, logo, favicon, renk, köken, e-posta gönderici adı ve doküman başlığını değiştirir;
  müşteri imajı yeniden derler ve doküman sitesini yeniden yayınlar; `LICENSE`/`NOTICE`
  Apache-2.0 kalır. MCP kayıt girdisi taslaktır (`server.json`); buradan npm'e yayın
  yapılmaz.

- **Proje şimdilik hobi projesidir, ticari SaaS değildir.** Satışta plan yoktur: Polar
  ödeme yolu kapalıdır (`BILLING_ENABLED` false kalır), checkout ve webhook
  `503 billing_disabled` döner ve dışarıya abonelik durumu çıkmaz. Hukuk metinleri ileride
  kullanılmak üzere `archive/legal/` altında arşivdedir ve yayında değildir. Kotalar plan başına aylık sayaçtır
  (`packages/billing/src/plans.ts`); kredi defteri ve `/api/credits` bakiye ucu bunların
  yanında vardır. Hakkı dolan plan, gövdesinde yükseltme yolu olan `402` döner.
- **Tuval durumu sunucuda saklanır.** `packages/app/src/canvas-page.ts` HTML, CSS ve betiği bir
  dizede tutar ve `sendHtml` ile sunar. React projesi, paketleyici adımı ve istemci
  yönlendiricisi yoktur: her yol (`/canvas`, `/workspace/{id}`) aynı belgeyi yükler. Her
  düzenleme `PUT /api/projects/{id}/canvas` ile geri alınabilir ayrı bir revizyon olarak
  kaydedilir; sayfa açılışta son durumu sunucudan okur, `localStorage` yalnız sunucuda state
  yoksa yedektir ve eski `version` ile kayıt `409 version_conflict` döner. Böylece iki açık
  sekme birbirinin değişikliğini sessizce ezmez.
- **Prompt injection ve sandbox sınırları açıkça sınırlıdır.** S3, güvenilmeyen depo
  içeriğini `<untrusted_repo_content>` bloğuna sarar ve her model cevabını Zod şemalarıyla
  doğrular. S4, container sandbox'larını 512 MB bellek, 0.5 CPU, 64 PID, ağ yok, salt okunur
  kök ve 64 MB yazılabilir tmpfs ile sınırlar; depo taraması en fazla 5.000 dosya, dosya
  başına 1 MB, derinlik 12, symlink yok ve 30 sn zaman aşımı kullanır. Öldürülen işler
  kotadan düşer.
- **Loglar pino JSON'dur, hata izleme isteğe bağlıdır.** Her istek `requestId` taşır
  (`x-request-id` olarak da döner), sırlar maskelenir ve loglar kapanışta boşaltılır.
  `SENTRY_DSN` verilirse hatalar düz `fetch` ile Sentry'ye gönderilir; yoksa süreçten
  hiçbir şey çıkmaz. Ayrıntı: `docs/reference/logging.md` ve
  `docs/reference/observability.md`.
- **Tema başlatma tek paylaşılan betiktir.** `ui-shell.ts` içindeki `THEME_BOOT_SCRIPT`
  önce `localStorage`, sonra `prefers-color-scheme` okur ve `data-theme` yazar; giriş sayfası,
  uygulama ekranları, `/canvas` ve `/api/docs` bunu paylaşır, böylece açık tema ilk açılışta
  ve API belgeleri sayfasında da çalışır.
- **Arayüz dili hesaba kaydedilir.** Ekranlar (`/giris`, `/workspace`, `/hesap/plan`,
  `/hesap/ayarlar`) ve tuval, metinlerini `packages/core/src/i18n/ui.ts` kataloğundan alır
  (8 dil). Oturum açmış kullanıcı dili `PATCH /api/settings/profile {locale}` ile kaydeder
  (`users.locale`, migration `0009_user_locale.sql`); yerel modda `arch_locale` çerezinde
  tutulur.
- **Statik analiz SonarCloud'da çalışır.** Proje `sonar-project.properties` üzerinden
  bağlıdır; sürüm 2.8.0 açık bulguları temizledi. Tek kural istisnası, CI servis
  konteynerindeki ve `scripts/dev-services.sh` içindeki geçici test parolalarını kapsar.
  Ayrıntı: `docs/reference/sonarcloud.md`.
- **Yerel mod tek kullanıcılıdır (tasarım gereği).** `OAUTH_ISSUER_URL` yoksa her istek
  `pro` planındaki tek yerel kullanıcıya çözülür (`packages/app/src/auth.ts`): oturum açma
  yoktur ve proje geçmişi kişi başına ayrılmaz. Üretim korumasının zorunlu tuttuğu OAuth
  değişkenleri verildiğinde OAuth 2.1 ve `arch_live_*` API anahtarları devreye girer;
  `DATABASE_URL` ile her kullanıcının projeleri, kullanımı ve planı kendi Postgres
  satırlarında tutulur.
- **Veritabanı başına tek uygulama süreci.** Yerel kalıcılık bir SQLite dosyasıdır (WAL,
  birden çok yazar süreç için güvenli); barındırılan kurulumda kalıcılık Postgres'tir ve
  Drizzle migrasyonları `pnpm db:migrate` ya da konteyner giriş noktasındaki `predeploy` adımıyla uygulanır.
  Kümeleme veya lider seçimi yoktur: veritabanı başına proxy arkasında tek sunucu çalıştırın.
- **Barındırılan indirmeler nesne depolama ister.** `S3_BUCKET` varsa paket içerik adresli
  anahtarla yüklenir ve presigned URL döner; yoksa ZIP yerel bir yola yazılır, indirme
  bağlantısı üretilmez.
- Görev metinleri node türüne göre şablonlanır; LLM yalnızca state üretir.
- Kabul kriterleri üretilir, hedef kod tabanında çalıştırılmaz.
- Sandbox komut çalıştırma izolasyonu sağlar; `podman`/`docker` imajı önceden çekilmiş
  olmalıdır.
- Web araması `auto` modunda anahtarsız DuckDuckGo'ya düşer; kalite sağlayıcıya bağlıdır.
- `rea` CLI'ı Node `^22.23.4 || ^24.22.1 || >=26.12.1` ister; eski Node'da köprü yerleşik
  analizöre düşer (`rea.engine: "static"`).
- Kurulan CLI aynı boru hattının tek bir esbuild paketidir; `pnpm build:cli` derler,
  `pnpm check:npx` `packages/cli` içindeki gerçek `archstudio` komutunu çalıştırır.

## Paket içeriği

- `ARCHITECTURE.md` (bileşenler + domain modeli + diagram), `WHITEPAPER.md`, `AGENTS.md`, `.cursorrules`
- `adr/ADR-*.md`
- `TASKS.md` ve `tasks/T-*.md` (kendi kendine yeterli görev paketleri)
- `.opencode/agents/{implementer,validator,reviewer}.md`
- `openapi.yaml`, `asyncapi.yaml`, `prisma/schema.prisma`, `diagram.mmd`
- `metrics.json`, `MANIFEST.md`

## Bellek profili

ZIP, `JSZip.generateNodeStream` çıktısının Node `PassThrough`'a köprülenmesiyle üretilir;
boyut, arşivi belleğe almadan sayan bir `Writable` ile ölçülür. `build-package` token
metriğini dosya dosya hesaplar. `packages/packager/tests/memory.test.ts` 24 MB'lık,
sıkıştırılamayan bir paketi `--expose-gc` ile ayrı süreçte profiller: canlı heap yükün
yarısının altında kalır, tek parça 4 MB'ı geçmez.

## Metrikler

Token sayımı gerçek BPE tokenizer (`gpt-tokenizer`) ile yapılır.

| Metrik | Hedef |
|---|---|
| `packet_prompt_tokens_p95` | ≤ 1500 |
| `packet_prompt_tokens_max` | ≤ 2500 |
| `context_slice_ratio` | ≤ 0.10 |
| `duplicate_context_ratio` | ≤ 0.05 |
| `files_per_task` | ≤ 5 |
| `dependency_depth` | ≤ 4 |
| `parallel_groups` | ≥ min(3, düğüm sayısı − 1) |
| `subagent_steps` | ≤ 8 |
| `contract_coverage` | 100% |
| `acceptance_coverage` | 100% |
| `validator_pass_rate` | 100% |
| `deterministic_checks` | ≥ 10 |
| `self_heal_rounds` | ≤ 2 |
| `unresolved_refs` | 0 |
| `deterministic_coverage` | ≥ 90% |
| `index_tokens` | ≤ 800 |
| `package_size_kb` | ≤ 500 |
| `state_to_package_ms` | < 10000 |

## Dokümantasyon ve plan

| Kaynak | Ne anlatır |
|---|---|
| [`docs/`](docs/README.md) | tüm dokümantasyon haritası |
| [`docs/architecture.md`](docs/architecture.md) | bileşenler, istek yaşam döngüsü, çok kiracılı veri yolu |
| [`docs/reference/state-versioning.md`](docs/reference/state-versioning.md) | `ArchState` sürüm sözleşmesi ve migrasyon |
| [`docs/reference/mcp.md`](docs/reference/mcp.md) | MCP araçları, taşımalar ve `payment_required` |
| [`docs/plan/project-summary.md`](docs/plan/project-summary.md) | geliştirici devir notu |
| [`docs/plan/audit-deferred.md`](docs/plan/audit-deferred.md) | 2026-12-27 denetiminden ertelenen işler |
| [`docs/audit/2026-12-27-denetim.md`](docs/audit/2026-12-27-denetim.md) | 2026-12-27 denetim raporu |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | kurulum, kontroller ve paket ekleme |
| [`docs/superpowers/specs/2026-11-22-agent-package-design.md`](docs/superpowers/specs/2026-11-22-agent-package-design.md) | özgün tasarım spesifikasyonu |
| [`docs/superpowers/plans/2026-11-22-usable-mvp.md`](docs/superpowers/plans/2026-11-22-usable-mvp.md) | özgün MVP planı |

## Lisans

Apache License 2.0 — bkz. [`LICENSE`](LICENSE). Telif 2026 Architect Studio katkıcıları.
Lisans patent hakkı (bölüm 3) tanır ve değiştirilen dosyaların belirgin değişiklik notu
taşımasını ister (bölüm 4b).
