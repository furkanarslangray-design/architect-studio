# Lansman Öncesi Kontrol Listesi

Bu liste Architect Studio'nun canlı lansmanından önce kalan işleri sırayla toplar.
Durum: 2026-12-17. Bir madde ancak doğrulandıktan sonra işaretlenir.

Proje şimdilik hobi projesi olarak yayınlanır; ticari SaaS değildir. Hukuk metinleri arşivde (`archive/legal/`) durur ve lansman şartı değildir. Polar ödeme yolu kapalıdır; ödeme, hukuk metinleri ve PR #28 maddeleri ticari SaaS lansmanı içindir, hobi lansmanı için şart değildir.

## 1. Tamamlananlar (17 Aralık 2026)

- [x] Yapılandırılmış log (pino, `requestId`, `x-request-id`, `redact`, `flush`, `LOG_LEVEL`)
- [x] `npx archstudio` paketi ve CLI girişi
- [x] CodeQL uyarıları giderildi, consistency/quality haftalık rutinlere bağlandı
- [x] AGENTS.md harita güncelleme kuralı, README (logger + npx), "What Architect Studio solves" sayfası, 5 ADR
- [x] Doküman turu: derin belgeler docs sitesinde, 57 sayfa

## 2. Ürün gerçekten ayağa kalkıyor mu

- [ ] Neon'da `architect_app` rolü ve uygulama veritabanı hazır
- [ ] `DATABASE_URL` ile migration'lar uygulanabiliyor, `APP_DATABASE_URL` doğru rolle bağlanıyor
- [x] Render'da ilk açılış tamamlandı, `/api/health` 200 dönüyor — 2026-12-22: canlı `GET /api/health` 200 (deploy `8bde2a3` sonrası)
- [ ] Prod ortam değişkenleri tam (`config.ts` zorunlu listesiyle karşılaştırıldı)
- [ ] Cloudflare R2 paket yükleme ve indirme gerçek ortamda denendi
- [ ] OAuth (GitHub) ile ilk giriş prodda yapıldı

## 3. Uçtan uca akış

- [ ] Kayıt, proje açma, fikir girme, tuvalde üretme ve paket indirme akışı canlıda baştan sona çalışıyor
- [ ] Repo tarama (repo, state) canlı bir örnek depoyla çalışıyor
- [ ] Tuvalin sunucudan geri okunması (yenileyince proje aynı geliyor) çalışıyor
- [ ] Hata durumları kullanıcıya anlaşılır mesaj gösteriyor (402, 401, 429, 500)
- [ ] Uçtan uca bu akışı doğrulayan tek bir E2E test ya da script var

## 4. Güvenlik

- [x] S3 prompt injection main'de ve CI yeşil (`c1b77ef`)
- [x] S4 sandbox limitleri main'de ve CI yeşil (`f77aaab`)
- [x] Sır taraması (gitleaks), Semgrep ve CodeQL main'de temiz — 2026-12-22: `main` `e2dd99d` CI'da secrets, Semgrep, CodeQL, SonarCloud, quality, verify, docker, consistency hepsi success; açık code scanning uyarısı 0
- [x] Dependabot PR'ları gözden geçirildi; güvenlik PR'ları yeşilse merge edildi — 2026-12-22: #29 `9cfe22c` (action-gh-release 3.0.6), #30 `e2dd99d` (8 paket + lockfile dedupe), ikisi de yeşil CI ile squash merge
- [ ] PR #28 (gizlilik metni) karara bağlandı
- [x] Rate limit ve kimlik doğrulama prodda bir kez elle denendi — 2026-12-22: 135 hatalı girişte 10x401 sonra 125x429 `rate_limited` (`Retry-After: 900`); oturumsuz `/api/projects` 401
- [ ] Rate limit çoklu instance testi: sayaç artık Postgres'teki `rate_limit_hits` tablosunda (`0010_rate_limit.sql`), atomik artırma. İki süreç aynı pencereyi paylaşır; Postgres yoksa bellek içi sayaç kalır ve bu tek instance demektir. Canlıda bir kez doğrulanacak.
- [ ] WAF/DDoS: **Render ücretsiz planında WAF yok.** Render planı yükseltilene kadar koruma kod tarafı tedbirlerle sınırlı: 256 KB gövde üst sınırı (`413 payload_too_large`), `requestTimeout` 30 sn + `headersTimeout` 15 sn, pahalı uçlarda (`/api/chat`, `/api/generate`, `/api/reverse`, `/api/reverse/jobs`, `/api/sandbox`) `RATE_LIMIT_EXPENSIVE_PER_MIN` (varsayılan 20) ile sıkı limit, tüm yanıtlarda güvenlik başlıkları.
- [x] Yüklenen paket taraması: 2026-12-22 canlı `--path-as-is /assets/../../etc/passwd` 400; tuval yol kaçışı ve boyut sınırı `packages/app/tests/security.test.ts` ile doğrulandı (`400 invalid_name`, `413`). Servis arşiv yüklemesi kabul etmez: servis arşiv yüklemesi kabul etmez. Kullanıcı girdisi tuval JSON'u ve tersine mühendislik yoludur. `limits.ts` S4 diliyle sınırlar (5.000 giriş, 1 MB/giriş, 512 MiB, 30 sn), yol kaçışı ve mutlak yolu `invalid_name` ile reddeder, aşımda `413 too_many_files` / `payload_too_large` döner. Yol okuma `reverse-guard.ts` allowlist'inden geçer (symlink ve `..` çözümlenir).
- [x] Güvenlik başlıkları: `Content-Security-Policy` (sayfalarda nonce'lı `script-src`, JSON'da `default-src 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Permissions-Policy`, prod'da `Strict-Transport-Security`. Test: `packages/app/tests/security.test.ts`
- [x] Prod sızma denemesi: 2026-12-22 — başlıklar `/giris` (nonce'lı CSP, HSTS), 300 KB gövde `POST /api/auth/login` 413 `payload_too_large`, `/assets/../../etc/passwd` 400, oturumsuz uçlar 401, login fırtınası 429. 402/403 elle tetiklenmedi, ikinci hesap yok.

## 5. Gelir ve krediler (hobi lansmanı için şart değil)

> Polar ödeme sağlayıcısı hobi yayınında kapalıdır (`BILLING_ENABLED=false`); bu bölümdeki
> maddeler ticari SaaS lansmanı içindir, hobi lansmanı şartı değildir.

- [ ] Ücretsiz katman limitleri (50/25/5) canlıda doğru uygulanıyor
- [ ] Kredi defteri çalışıyor; kredi yükleme ve iade için panel ya da HTTP ucu kararı verildi
- [ ] `CREDIT_COSTS` değerleri gözden geçirildi (şu an üç işlem de 1)
- [ ] Sandbox kullanımının krediden düşülüp düşülmeyeceği karara bağlandı (şu an düşmüyor)
- [ ] Polar açılacak mı kararı verildi; açılacaksa sandbox ile test kartıyla bir ödeme denendi
- [ ] Ödeme sağlayıcısı açık değilse plan seçtirme ve ödeme ekranı doğru davranıyor

## 6. Arayüz

- [ ] Workspace listesi ekranı hazır
- [ ] Plan ve kota ekranı hazır, kalan kota görünür
- [ ] Ayarlar ekranı hazır (profil, API anahtarları, oturumlar)
- [ ] Mobil görünüm elden geçirildi
- [ ] Erişilebilirlik temel kontrolleri geçti (klavye, odak, etiketler, kontrast)

## 7. Doküman ve sürüm

- [x] README, docs sitesi ve ADR'ler güncel; `check:links` yeşil — 2026-12-22: `pnpm check:links` 94 dosya, kırık bağlantı yok; `pnpm docs:build` 62 sayfa, 555 arama girdisi; yeni ADR `0006-security-hardening.md`
- [ ] Docs sitesi canlıda yayında (GitHub Pages)
- [ ] Sürüm numarası ve CHANGELOG lansman sürümüne çekildi, etiket atıldı

## 8. Operasyon ve gözlem

- [ ] Hata izleme (logların ötesinde) kuruldu ve prodda olay üretiyor
- [ ] Yedekleme ve geri yükleme bir kez denendi (veritabanı ve R2)
- [ ] Sağlık kontrolü ve temel uyarılar (health düştü, 5xx arttı) kuruldu
- [ ] Rollback adımı yazılı: son çalışan sürüme nasıl dönülür
- [ ] Destek kanalı (`SUPPORT.md` ve e-posta) lansmana hazır

## 9. Lansman günü

- [ ] `main` yeşil, lansman commit'i ve etiketi uzakta
- [ ] Prod deploy edildi ve sürüm doğrulandı
- [ ] Duman testi: kayıt, giriş, bir üretim, bir indirme
- [ ] Docs sitesi ve README lansman sürümünü gösteriyor
- [ ] Duyuru metni ve ilk kullanıcı yönlendirmesi hazır

## 10. Lansman sonrası mimari riskler

Bunlar bugünü bozmaz, büyüme adımında karşımıza çıkar.

- [ ] Rate limit, oturumlar ve iş kuyruğu bellekte; tek süreç varsayımı. İkinci instance açılmadan önce DB'ye ya da Redis'e taşınmalı
- [ ] Sandbox prod container'ında (Podman/Docker yoksa) sessizce atlanıyor; prodda yoksa açıkça "doğrulanamadı" demeli
- [ ] Migration'lar deploy'da otomatik çalışmıyor; deploy'a adım ya da açılışta şema sürümü kontrolü eklenmeli
- [ ] Kota ve kredi iki ayrı defter; aynı işlemde ve idempotent düşmeli, sandbox kullanımı da sayılmalı
- [ ] RLS ve `withTenant` disiplini kurala bağlı; tarama testi yeni tabloları kendiliğinden kapsamıyor
- [ ] Yedek ve geri yükleme hiç denenmedi (Neon ve R2)

## Açık kararlar

| Karar | Durum | Not |
|---|---|---|
| Polar açılacak mı | bekliyor | Hobi lansmanı, ödeme şart değil |
| Sandbox krediden düşülecek mi | bekliyor | Şu an düşmüyor |
| Kredi yükleme ve iade ucu | bekliyor | Panel mi, HTTP ucu mu |
| Hukuk metinleri | arşivde | Hobi lansmanı, ileride ticarileşince ele alınacak |
| PR #28 | bekliyor | Gizlilik metninden kişisel veri satırını kaldırıyor |
