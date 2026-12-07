# Dağıtım (production) yapılandırması

Bu sunucu yerel geliştirmede her şeyi belleğe düşürebilir: `DATABASE_URL` yoksa
auth/billing store'ları in-memory olur, `S3_BUCKET` yoksa indirme linki üretilmez,
`POLAR_ACCESS_TOKEN` yoksa meter no-op çalışır. Bu davranış `pnpm dev` ve çevrimdışı
test paketi için doğrudur; production'da restart'ta oturum, plan ve indirme linki
kaybı demektir.

Bu yüzden `NODE_ENV=production` altında sunucu **eksik yapılandırmayla açılmaz**:
`createServer()` daha hiçbir store kurulmadan durur ve tek bir mesajda eksik olan
tüm değişkenleri adlandırır.

## Zorunlu değişkenler

| Değişken | Ne için | Eksikse |
|---|---|---|
| `DATABASE_URL` | Postgres: auth store (OAuth client/token, API key) ve billing store (plan + `usage_events`) | Oturumlar, planlar ve kota defteri bellekte kalır; restart'ta kaybolur |
| `OAUTH_ISSUER_URL` | Bu sunucunun public origin'i; auth'u açar | Auth kapalı kalır, her istek yerel kullanıcıya düşer |
| `GITHUB_CLIENT_ID` | GitHub OAuth girişi | `/authorize` ve callback çalışmaz |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth girişi | Aynı |
| `S3_BUCKET` | Üretilen ZIP'lerin nesne depolaması (S3/R2/MinIO) | Hosted indirme yok; `memory://` linki hiçbir şeyi servis etmez |
| `S3_ACCESS_KEY_ID` | Bucket kimliği | Store kurulamaz |
| `S3_SECRET_ACCESS_KEY` | Bucket sırrı | Store kurulamaz |
| `POLAR_ACCESS_TOKEN` | Kullanım olaylarının Polar'a gönderimi | Meter no-op kalır, kullanım faturalanmaz |

`S3_BUCKET` verildiğinde `S3_ENDPOINT` da gerekir (`S3_REGION` varsayılanı `auto`,
R2 için doğrudur). `S3_BUCKET` set edilip `S3_ENDPOINT` boşsa store yapılandırma
hatası verir; bu, yerel dosyaya sessiz dönüşten daha iyidir.

Diğer üretim ayarları (zorunlu değil): `POLAR_CHECKOUT_URL` (402 yanıtlarındaki
yükseltme linki), `POLAR_WEBHOOK_SECRET` (webhook rotasını açar),
`POLAR_PRODUCT_PRO` / `POLAR_PRODUCT_TEAM` (ürün → plan eşlemesi),
`ARCHITECT_QUOTA_<PLAN>_<ACTION>` (kota tablosunu ezer),
`OAUTH_ISSUER_URL` ile birlikte `GITHUB_*`.

## Hata örneği

```text
Error: Refusing to start with NODE_ENV=production: 3 required environment
variables are missing: DATABASE_URL, S3_BUCKET, POLAR_ACCESS_TOKEN. Memory-backed
state is not allowed in production; set the variables above, or set
ARCHITECT_ALLOW_EPHEMERAL_STATE=1 for a deliberately ephemeral demo.
```

## Bilinçli olarak geçici (ephemeral) çalıştırma

`ARCHITECT_ALLOW_EPHEMERAL_STATE=1` açıkça verilirse production'da in-memory
store'lara izin verilir. Bu yalnızca **dayanıklılık** değişkenlerini gevşetir:
`DATABASE_URL`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
`OAUTH_ISSUER_URL`, GitHub ve Polar anahtarları yine zorunludur; onlar restart
davranışını değil, kimin ne yapabildiğini ve neyin faturalandığını belirler.

Bu bayrak bir demo/staging kaçış yoludur, üretim için değil: restart'ta kullanıcılar
ve planlar kaybolur, indirme linkleri `memory://...` olur. Bayrak olmadan
production'da memory store'a düşen her yol (auth store, billing store, object
store) aynı mesajla reddedilir.

## Kontrol listesi

1. `NODE_ENV=production` ile imajı çalıştır (`node dist/server.cjs`); eksik
   değişkende süreç tek mesajla durmalı. Yayınlanan bundle minified'dır ve
   source map içermez — bu tersine mühendislik maliyetini artırır, güvenlik
   sınırı değildir ([`../security/release-builds.md`](../security/release-builds.md)).
2. `GET /api/health` ve `GET /api/version` yanıt versin.
3. `POST /mcp` kimliksiz istekte `401` dönsün (asla `402`).
4. `packages/db` migration'larını ayrı bir adımda uygula (`pnpm db:migrate`).
