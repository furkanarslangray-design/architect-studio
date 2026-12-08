# what.md — bu gecenin batch planı (6 Aralık 2026)

Sıra: her batch tek oturum, bitince sonraki. Kod yazımı chat'te, tag/release Buffy'de.

**Değişmez kural (her batch için):**
1. TÜM testler ve typecheck yeşil değilse commit yok, push yok. Kırık bağlantı kontrolü (`pnpm check:links`) de yeşil olacak.
2. Yeşilse doğrudan `main`'e commit + push (dal/PR yok, force yok).
3. En az CPU: yalnız etkilenen Nx hedefleri (`pnpm nx affected -t typecheck test`), ağır veya tekrarlı tam koşu yok; container/servis sadece o batch gerçekten gerektiriyorsa ve iş sonunda kapatılacak.
4. En az internet: yeni bağımlılık yok; `pnpm install` yalnız lockfile değiştiyse; imaj pull'ları tek seferlik ve gerekliyse.

**Özellik dondurma (6 Aralık'tan itibaren):** yeni yetenek eklenmiyor. Bundan sonraki tüm batch'ler hata düzeltme, güvenlik, tutarlılık ve onboarding kolaylığı ile sınırlı. Yeni özellik ancak kullanıcı açıkça isterse.

## Batch -1 — (İLK İŞ) CI hatası + ana dal koruması
1. **CI hatası:** `main` @ fa31091'de `verify` düştü. Sebep: `packages/app/tests/readme-diagrams.test.ts` README.md ve README.tr.md içinde en az 10 Mermaid bloğu bekliyor; diyagramlar `docs/architecture.md`'ye taşındığı için sayı düştü.
   Düzeltme: test artık depodaki TÜM Markdown dosyalarındaki Mermaid bloklarını tarayacak (README + README.tr + docs/**), toplamda en az 10 blok isteyecek ve her birini `mermaid.parse` ile doğrulayacak. Testi zayıflatmak yok; kapsamı doğru dosyalara genişlet.
2. **Ana dal koruması:** yapıldı (6 Aralık) — force-push kapalı, silme kapalı, linear history, zorunlu kontroller `verify` + `docker`, admin muafiyeti açık (doğrudan push akışı bozulmasın).

## Batch 0 — Doküman sitesi (koşuyor)
`docs/` ağacından statik site, GitHub Pages'e Actions ile yayın, README'ye bağlantı.
Kabul: canlı URL, site içi gezinme çalışıyor, kırık bağlantı yok.

## Batch 1 — Vitrin son kat
- README'ye gerçek terminal çıktısı görseli (init → generate → dosya ağacı).
- 15–20 saniyelik demo GIF (terminal), `docs/assets/` altında.
- 1280×640 social preview görseli.
- `examples/README.md` galerisine çıktı önizlemeleri + alt metinler.
Kabul: görseller depoda, iki README'de ve galeride kullanılıyor, alt metinleri var.

## Batch 1.6 — Sürüm/toolchain tutarlılığı + bağımlılık çakışması + 8 Dependabot PR
- **Toolchain tutarlılığı:** `.nvmrc` (24.22.1), `package.json` `engines`/`devDependencies.node`, CI workflow'ları, Dockerfile base imajı, `pnpm/action-setup` sürümü ve dokümanlardaki Node/pnpm sürümleri tek kaynaktan okunacak şekilde hizala. Çelişki varsa tek doğru sürüm seç ve her yerde ona çek.
- **Doküman tutarlılığı:** sürüm numarası her yerde 2.4.0 (package.json, `APP_VERSION`, `MCP_SERVER_VERSION`, README/README.tr tabloları, CHANGELOG, docs). Kalan `2.3.0` referanslarını ve taşınmış dosya yollarını tara, düzelt.
- **Bağımlılık çakışması:** `rea-agents` (6.10.1 → 7.0.0) ve `@types/node` (24 → 26) ile npm minor/patch grubunda çakışma var. Tek tek dene: yükselt, typecheck+testleri gerçekten koştur, kırılanı düzelt; uyumsuz olanı gerekçesiyle geri al.
- **8 açık Dependabot PR'ı (hepsi kırmızı):** #4 checkout 6→7, #5 docker/login-action 3→4, #6 docker/build-push-action 6→7, #7 softprops/action-gh-release 2→3, #8 docker/setup-buildx-action 3→4, #9 npm minor+patch (6 paket), #10 @types/node, #11 rea-agents 7.
  Yöntem: mümkün olanı doğrudan merge et; güncel `main`e karşı geçemeyeni yerelde uygula, testleri yeşile al, tek commit'le `main`e koy ve PR'ı "superseded" gerekçesiyle yorumlayıp kapat. Her PR için tek satırlık sonuç (merge / supersede / erteleme gerekçesi). 8 ayrı CI koşusu tetiklemek yok — minimum CPU.

## Batch 1.7 — README çelişkileri + açık kaynak/ticari ayrım tablosu (ilk izlenim)
- **Çelişkiyi kaldır:** README (EN+TR) girişinde 2.4.0 ile OAuth 2.1, Postgres multi-tenancy, R2/S3 ve Polar'ın geldiği yazıyor; "Deliberate limits" bölümünde ise hâlâ "kimlik doğrulama yok, uzak veritabanı yok" tipi ifadeler duruyor. Bu bölümü güncelle: hangi kısıt hâlâ geçerli, hangisi 2.4.0 ile kalktı — tek tek yaz, çelişki bırakma.
- **Yerel vs hosted tablosu:** yeni `docs/getting-started/local-vs-hosted.md` — ücretsiz/yerel kullanım ile barındırılan ticari sürümün farkları (kimlik, çok kiracılılık, nesne depolama, kota, faturalandırma), plan/kota tablosu (free 50 / pro 2.000 / team 10.000 generate; $9 ve $29; 14 gün kart istemeden deneme; aşımda sert kota, sürpriz fatura yok). README'den bu sayfaya bağlantı.
- **Doküman taraması:** "not implemented / not supported / no auth" gibi ifadelerin tamamını `grep -rn` ile çıkar, her birini kodla karşılaştır. Yalnız doğru olanı bırak.

## Batch 2 — Gerçek altyapı kanıtı
- Postgres: podman rootless `postgres:16`, `ARCHITECT_MIGRATE=1`, `TEST_DATABASE_URL`; kiracı izolasyonu, migration idempotency, eşzamanlı yazma testleri gerçek DB'de.
- MinIO: presigned indirme, dedupe, içerik adresli anahtarlar; in-memory yerine gerçek S3 API'si.
- **Kiracı izolasyonu uçtan uca:** bir kullanıcının projeleri, revizyonları, API anahtarları ve depodaki ZIP paketleri başka bir kullanıcı tarafından hiçbir yoldan erişilemiyor olmalı — HTTP, MCP ve presigned URL üçü için ayrı test. Presigned URL başka kiracının anahtarıyla üretilemiyor; tahmin edilen bir worker anahtarı 403 dönüyor.
- `docs/operations/` altına "gerçek DB/obje depolama ile doğrulama" notu.
Kabul: gerçek servislere karşı geçen testlerin çıktısı; container'lar test sonunda kapanıyor.

## Batch 3 — E1: plan limitleri, fiyat, deneme (karar verildi)
Politika: cömert limit, kullanıcıya ucuz fiyat, sürpriz fatura yok (sert kota + net yükseltme çağrısı, metered overage yok).

| Plan | Fiyat | Generate/ay | Chat/ay | Reverse job/ay | Koltuk |
|---|---|---|---|---|---|
| free | $0 | 50 | 25 | 5 | 1 |
| pro | $9/ay · $90/yıl | 2,000 | 1,000 | 200 | 1 |
| team | $29/ay · $290/yıl | 10,000 | 5,000 | 1,000 | 5 (+$5/koltuk) |

- Deneme: 14 gün pro, kart istemeden; bitince otomatik free'ye düşer, veri silinmez.
- Aşım: istek `402 payment_required` + `upgrade` bağlantısı; kalan kota ve sıfırlanma tarihi yanıtta. Fazla kullanım faturalanmaz.
- Yıllıkta 2 ay bedava; iptalde dönem sonuna kadar erişim.
- Uygulanacaklar: varsayılan kota tablosu (`ARCHITECT_QUOTA_<PLAN>_<ACTION>` varsayılanları), Polar ürün eşlemesi, deneme alanı/akışı, `402` gövdesinde kalan kota, `docs/reference/` fiyat tablosu, `CHANGELOG`.
Kabul: kota testleri yeni sayılarla yeşil; fiyat/limit tablosu dokümanda; deneme akışı testli.

## Batch 3.5 — Ticari kritik yolun uçtan uca testi (staging)
Not: gerçek Polar hesabı ve GitHub OAuth app sırları gerektirir — sırlar yoksa bu batch "hazırlık + stub ile uçtan uca" olarak koşulur ve eksik kalan adımlar açıkça raporlanır.
- Ödeme akışı: Polar checkout → webhook → plan güncelleme → API anahtarı/OAuth yetkisi oluşması → kotanın yeni plana geçmesi. Tek bir entegrasyon testi, gerçek HTTP üzerinden, staging env ile.
- Kota aşımı UX'i: limit dolduğunda HTTP `402 payment_required` ve MCP `isError + structuredContent` aynı bilgiyi taşıyor mu; `upgrade` bağlantısı, kalan kota ve sıfırlanma tarihi doğru mu.
- Deneme akışı: 14 gün pro, kart istemeden; süre bitince free'ye düşüş, verinin korunması.
- Politika: **özellik dondurma** — bu batch yalnız kanıt ve düzeltme; yeni yetenek yok.

## Batch 3.6 — MCP güvenlik sertleştirmesi
- Araç girdileri: her MCP aracının zod şeması katı (`strict`), bilinmeyen alan reddi, uzunluk/ boyut sınırları (payload, dosya sayısı, yol derinliği), yol kaçışı ve semlink kontrolü.
- Yetki: araç bazında kapsam (`generate`, `reverse`, `files`) — kota/entitlement kararı araç yürümeden önce; kiracı kimliği her çağrıda taşınıyor, tenant dışı kaynak erişimi 403.
- Kötüye kullanım: araç başına zaman aşımı, eşzamanlılık sınırı, hız limiti (kiracı başına), pahalı işlemlerde (reverse/clone) üst sınır ve iptal.
- Çıktı güvenliği: araç yanıtlarında sır/sunucu yolu/dosya sistemi detayı sızmıyor; hata maskesi tutarlı; loglarda kimlik doğrulayıcı bilgi yok.
- Test: fuzz girdileri, sınır aşımı, tenant dışı erişim, zaman aşımı ve iptal senaryoları; hepsi `packages/mcp/tests` altında. `docs/security/threat-model.md` güncellenecek.

## Batch 3.7 — Kod karartma + HWID tabanlı deneme koruması
- **Kod karartma (yalnız dağıtım artefaktları):** repo açık kalır, kaynak okunabilir kalır. Karartma sadece yayınlanan çıktıda: `dist` build'inde esbuild `minify` + `keepNames: false`, `sourcemap: false`, tanımlayıcı kısaltma, sabit string'lerin (upgrade URL'leri, iç endpoint yolları) tek yerde toplanması. Docker imajına kaynak/yorum sızdırmama (`pnpm deploy --prod`, `.map` yok) ve `NODE_ENV=production`'da stack trace'in istemciye dönmemesi. Tersine mühendisliği *engellemez*, maliyeti artırır — dokümanda böyle yazılacak, "güvenlik" diye sunulmayacak.
- **HWID tabanlı deneme:** `trial_device_id` (istemciden gelen, makine parmak izi) + sunucu tarafı tuzlanmış hash (HMAC, `API_KEY_PEPPER` türevi). Kurallar: aynı HWID ikinci deneme alamaz, tek HWID'de en fazla N (2) aktif deneme, deneme bitince cihaz serbest kalır, HWID değişimi deneme süresini sıfırlamaz. Cihaz parmak izi **yalnız hash** olarak saklanır, ham değer loglanmaz; gizlilik notu `docs/security/privacy.md`'ye.
- **Sınırı açıkça yaz:** HWID istemci tarafında üretildiği için taklit edilebilir; caydırıcıdır, kanıt değildir. Asıl koruma e-posta/ödeme tarafındaki tekrar deneme engeli + kota.
- Testler: aynı HWID ile ikinci deneme reddi, farklı HWID ile kabul, hash'in deterministik ve tuzlu olması, süre bitince serbest kalma.

## Batch 3.8 — CodeQL: 13 yüksek uyarıyı kapat + depoya özel kod tarama yapılandırması
- **Uyarıları gerçekten düzelt** (dismiss etme): main `63ecd9e` üzerinde 13 açık `high` CodeQL uyarısı var, çoğu `js/incomplete-multi-character-sanitization` ve `js/incomplete-sanitization`. Bilinen noktalar: `scripts/build-docs.mjs` (HTML/script temizleme ~satır 60-67), `scripts/check-links.mjs` (~64), `packages/app/src/web-search.ts` (~143), `packages/generators/src/mermaid.ts` (~24, ters bölü kaçışı), `packages/packager/src/build-package.ts` (~171 sır redaksiyonu), `packages/cloud/src/index.ts` (~52 yol parçası), `packages/validators/src/index.ts` (~480 JSON-pointer). Tam liste için `gh api repos/furkanarslangray-design/architect-studio/code-scanning/alerts?state=open&per_page=50` (token yoksa `security/code-scanning` sayfasındaki dosya:satır listesi esas).
- **Tek yerde temizleyici:** yeni `packages/core/src/text.ts` — `escapeHtml`, `stripTags`, `redactSecrets`, `slugify`. Regex döngüsü yerine tek geçişli karakter taraması (CodeQL'in kabul ettiği biçim: `<` ve `>` karakterlerini tek tek eleyen, tekrar gerektirmeyen implementasyon). Tüm çağrı yerleri bu modüle bağlanacak; kopyala-yapıştır regex kalmayacak. Sır redaksiyonunda tek geçişli maskeleme (regex'i tekrar tekrar uygulamadan).
- **Tarama yapılandırması (advanced setup):** `.github/workflows/codeql.yml` + `.github/codeql/codeql-config.yml`:
  - `languages: javascript-typescript`, `build-mode: none`, `queries: security-extended` (varsayılan yerine daha kapsamlı güvenlik sorguları), `threat-model: remote_and_local`.
  - `paths-ignore`: `docs/**`, `site/**`, `examples/**`, `evals/**`, `**/*.test.ts`, `scripts/fixtures/**` — üretilen/doküman dosyaları gürültü yapmasın.
  - Tetik: `main` push, PR (main), haftalık cron. `permissions: security-events: write, contents: read`. `timeout-minutes: 20`, concurrency. Action sürümleri diğer workflow'larla aynı major'da.
  - YAML'ı parse ederek doğrula. **Varsayılan (default) kurulumu kapatmayı ben yapacağım** — workflow main'e girdikten sonra; sen dokunma.
- PR bacaklarını da bu batch'te kontrol et: açık PR kalmadıysa raporla.
- Ek kanıt: düzeltmeler sonrası `pnpm test` + typecheck yeşil; `scripts/build-docs.mjs` davranışı aynı kalsın (docs:build 33 sayfa, check:links temiz).

## Batch 4 — B1: Task 7 klonlama
`packages/reverse/src/clone.ts` — üretilen mimariyi mevcut projeye uyarlama. Golden dosya testleri, `docs/reference/` sözleşmesi.
Kabul: testler yeşil, sözleşme dokümanda.

## Batch 5 — v2.5.0 sürümü
Batch 3–4 bittiyse: sürüm dosyaları (package.json, APP_VERSION, MCP_SERVER_VERSION, testler, README'ler), CHANGELOG bölümü, tag + release (Buffy).

## Ertelenen
- C1 — Task 8 `ARCHITECT_REMOTE_MODE`: ağ ve container gerektirir, gece için riskli; yarına.
- D2/D4 (gerçek Polar + GitHub OAuth canlı): hesap/sır gerektirir, sende.

## Batch 6 — (SON İŞ) Dokümantasyon derinleştirme + eksik Mermaid şemaları
- Açıklamaları artır: her doküman sayfasında "ne, neden, nasıl" akışı; soyut geçen yerleri somut örnek, komut çıktısı ve uçtan uca senaryoyla destekle. Var olan doğru içeriği silme, üzerine yaz.
- Şema envanteri çıkar: hangi kavramın diyagramı yok, listele. En az şunlar için Mermaid ekle (mevcutlarla çakışmayacak şekilde):
  - Kimlik akışı: OAuth 2.1 + PKCE + GitHub → token → API anahtarı (`sequenceDiagram`)
  - Kota/entitlement kararı: istek → `authorize()` → 402/izin → meter (`flowchart`)
  - Polar webhook → plan güncelleme → `billing_events` replay (`sequenceDiagram`)
  - Nesne depolama: yükleme → içerik adresli anahtar → dedupe → presigned indirme (`flowchart`)
  - MCP taşıma katmanı: stdio / Streamable HTTP, tenant kapsamı (`flowchart`)
  - Migration ve şema sürümleme akışı (`stateDiagram-v2`)
  - Deployment topolojisi: reverse proxy → app → Postgres → S3 (`flowchart`)
  - İstek yaşam döngüsü uçtan uca: client → app → core → packager → ZIP (`sequenceDiagram`)
- Kurallar: `docs/architecture.md` tek referans noktası kalsın; diğer sayfalar oraya bağlansın, aynı diyagramı iki yerde tutma. Her diyagramın altına tek cümlelik açıklama. README'lere diyagram yığmak yok.
- Doğrulama: `readme-diagrams.test.ts` kapsamı tüm Markdown'a genişlediği için yeni bloklar da `mermaid.parse` ile sınanacak — geçmeyen şema bırakma. `pnpm check:links` + typecheck + testler yeşilse `main`'e commit + push.


## Batch 6.5 — ADR'ler + gerçek kullanım senaryoları + kullanım kılavuzu
- **ADR dizini:** `docs/adr/` + `template.md` + indeks. Geçmişe dönük ilk kayıtlar (her biri kısa: bağlam, karar, sonuçlar, alternatifler): MCP-first + HTTP API ikilisi; şema→kod üretiminin deterministik olması (LLM yok, aynı girdi aynı SHA); SQLite/Postgres çift destekli depo ve tek süreç sınırı; OAuth 2.1 + `arch_live_*` API anahtarı ve `API_KEY_PEPPER`; kota/entitlement'ın `packages/billing` içinde tek yerde toplanması; Polar'ın faturalandırma kaynağı olması ve webhook imzası; R2/S3 içerik adresli ZIP depolama.
- **Gerçek kullanım senaryoları:** `docs/guides/scenarios/` altında uçtan uca, çalıştırılabilir 4–6 senaryo. Her biri: amaç, ön koşul, tam komut, gerçek çıktı, üretilen dosya ağacı, "ne zaman bu senaryo" ve sık hatalar. Konular: (1) sıfırdan CLI ile proje üretimi, (2) MCP üzerinden Claude/Cursor'dan üretim, (3) mevcut koddan reverse ile mimari çıkarımı, (4) üretilen kodu yeniden üretip SHA'nın aynı çıkması (determinizm kanıtı), (5) `doctor` ile sapma tespiti + düzeltme döngüsü, (6) barındırılan modda API anahtarı → kota → `402` görme. Komutlar gerçekten koşturulacak, uydurma çıktı yazılmayacak.
- **Kullanım kılavuzu:** `docs/guides/handbook.md` — kurulumdan ilk üretime 10 dakikalık yol, günlük iş akışı, takım içi kullanım (paylaşılan şema dosyası, sürümleme), geri alma/rollback, doküman haritası. README'den ve `docs/README.md` indeksinden bağlantı.
- README (EN+TR): "Neden böyle" bölümü ADR dizinine, "Kullanım" bölümü senaryolara ve handbook'a bağlanacak.

