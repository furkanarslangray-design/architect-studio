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

## Render + Neon (ücretsiz, kart gerekmez)

Depodaki `render.yaml` bir Blueprint tanımlar: Docker runtime, `plan: free`,
`region: frankfurt`, `autoDeploy: true`, sağlık yolu `/api/health`. Port
sabitlenmez; Render `PORT` verir ve kod `process.env.PORT` okur.

### Değerler nereden alınır

| Değişken | Kaynak |
|---|---|
| `DATABASE_URL` | Neon → Connection string → **direct** (pooler değil), sonunda `sslmode=require`. Migration'ları ve rol kurulumunu bu bağlantı yapar. |
| `APP_DATABASE_URL` | Aynı Neon veritabanı, kullanıcı `architect_app`, senin seçtiğin güçlü parola. Parola bu URL'dedir; ilk açılışta rol bu parolayla oluşturulur. |
| `OAUTH_ISSUER_URL` | Render servisinin adresi: `https://<ad>.onrender.com`. |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | GitHub → Settings → Developer settings → OAuth Apps. Callback: `https://<ad>.onrender.com/oauth/callback`. |
| `SESSION_SECRET` | Kendi üret: `openssl rand -base64 48`. |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION` | Cloudflare R2 veya başka S3 uyumlu depo. R2 için `S3_REGION=auto`. |
| `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`, `POLAR_PRODUCT_PRO`, `POLAR_PRODUCT_TEAM`, `POLAR_CHECKOUT_URL` | Polar paneli. Webhook gizli anahtarı, webhook adresi kaydedilince üretilir. |

Değerler repoya girmez: `render.yaml` her sırrı `sync: false` olarak listeler,
sahip panelden doldurur. `TRUST_PROXY=1` Blueprint'te hazırdır; Render TLS'i
kendisi sonlandırdığı için hız sınırı `X-Forwarded-For` adresini kullanır ve
oturum çerezi üretimde `Secure` olur.

### İlk deploy sırası

1. Neon'da ücretsiz proje aç, veritabanını oluştur, **direct** bağlantı
   dizesini kopyala (`DATABASE_URL`).
2. `APP_DATABASE_URL` için aynı ana bilgisayarı, `architect_app` kullanıcısını ve
   kendi parolanı yaz. Rolü elle oluşturma; konteyner açılışta oluşturur.
3. Render → New → Blueprint → bu depoyu seç. `render.yaml` okunur ve servis
   `architect-studio` adıyla kurulur; adres `https://architect-studio.onrender.com`
   olur (ad başkası tarafından alınmışsa Render sonuna ek getirir, `OAUTH_ISSUER_URL`
   ve webhook adresini ona göre güncelle).
4. Panelde `sync: false` değişkenlerin hepsini doldur. `OAUTH_ISSUER_URL` servis
   adresiyle birebir aynı olmalı.
5. Deploy'u başlat. Konteyner önce `predeploy.mjs` ile migration setini sahip
   rolüyle uygular, `architect_app` rolünü ve izinlerini kurar, sonra sunucuyu
   `APP_DATABASE_URL` ile açar. `/api/health` `200` dönene kadar bekle.
6. Polar panelinde webhook adresi:
   `https://<ad>.onrender.com/api/webhooks/polar`. Gizli anahtarı
   `POLAR_WEBHOOK_SECRET` alanına yaz ve servisi yeniden başlat.

Migration komutu repoda `pnpm db:migrate` olarak vardır (yerel ve CI için).
İmajda aynı işi `node predeploy.mjs` yapar; ikisi de aynı Drizzle kayıt tablosunu
kullandığı için birbirinin üstüne yazmaz.

### Ücretsiz katman ve webhook

Render'ın ücretsiz web servisi yaklaşık 15 dakika istek almazsa uyur. İlk istek
servisi uyandırır ve açılış yaklaşık 50 saniye sürebilir. Polar webhook'u bu
sırada zaman aşımına uğrarsa Polar tekrar dener; kalıcı bir kayıp beklenmez ama
gecikme olur. Ödeme olaylarının anında işlenmesi gerekiyorsa ücretli plana geç
veya servisi düzenli bir istekle uyanık tut. Uyku sırasında adres değişmez;
webhook adresi sabit kalır.
