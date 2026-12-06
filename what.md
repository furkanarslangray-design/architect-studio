# what.md — bu gecenin batch planı (6 Aralık 2026)

Sıra: her batch tek oturum, bitince sonraki. Kod yazımı chat'te, tag/release Buffy'de.

**Değişmez kural (her batch için):**
1. TÜM testler ve typecheck yeşil değilse commit yok, push yok. Kırık bağlantı kontrolü (`pnpm check:links`) de yeşil olacak.
2. Yeşilse doğrudan `main`'e commit + push (dal/PR yok, force yok).
3. En az CPU: yalnız etkilenen Nx hedefleri (`pnpm nx affected -t typecheck test`), ağır veya tekrarlı tam koşu yok; container/servis sadece o batch gerçekten gerektiriyorsa ve iş sonunda kapatılacak.
4. En az internet: yeni bağımlılık yok; `pnpm install` yalnız lockfile değiştiyse; imaj pull'ları tek seferlik ve gerekliyse.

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

## Batch 2 — Gerçek altyapı kanıtı
- Postgres: podman rootless `postgres:16`, `ARCHITECT_MIGRATE=1`, `TEST_DATABASE_URL`; kiracı izolasyonu, migration idempotency, eşzamanlı yazma testleri gerçek DB'de.
- MinIO: presigned indirme, dedupe, içerik adresli anahtarlar; in-memory yerine gerçek S3 API'si.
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
