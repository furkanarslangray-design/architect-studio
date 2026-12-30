# Gözlemlenebilirlik (hata izleme)

Loglar sürecin içinde kalır; dışarıya hata olayı göndermek için
`packages/app/src/observability.ts` kullanılır. Ek kütüphane yoktur: DSN varsa
Sentry envelope API'si düz `fetch` ile çağrılır, DSN yoksa `captureError` sessiz
bir no-op olur ve hiçbir ağ isteği yapılmaz.

## `captureError(err, context)`

```ts
import { captureError } from "./observability";

void captureError(error, {
  requestId,
  route: "/api/reverse",
  method: "POST",
  statusCode: 500,
  source: "http",
});
```

`context` alanları:

| Alan | Anlam |
| --- | --- |
| `requestId` | HTTP `x-request-id` değeri; aynı olayın tekrarını engeller |
| `route` / `path` | İstek yolu veya iş adı |
| `method` | HTTP metodu |
| `statusCode` / `status` | Yanıt veya hata durum kodu |
| `jobId`, `messageId` | Arka plan işi ve mail kimliği; tekrar engellemede kullanılır |
| `source`, `code` | Olay kaynağı (`http`, `reverse_job`, `mail`, ...) ve hata kodu |

Olay `event_id`, `timestamp`, `environment`, `release`, `requestId`, `route`,
`method`, `statusCode`, `version` (`SERVICE_VERSION`) ve `sdk` alanlarını taşır.
Hata istisnası (`exception`) ve bağlam (`extra`, `tags`) olayla birlikte gider.

## Ortam değişkenleri

Bu değişkenler isteğe bağlıdır; `config.ts` zorunlu üretim listesine eklenmez.

| Değişken | Varsayılan | Ne yapar |
| --- | --- | --- |
| `SENTRY_DSN` | boş | Envelope endpoint'ini, public key'i ve proje kimliğini belirler; boşsa hiçbir şey gönderilmez |
| `SENTRY_SAMPLE_RATE` | `1` | 0–1 arası örnekleme oranı; `0` hiç göndermez, geçersiz değer `1` sayılır |
| `SENTRY_ENVIRONMENT` | `NODE_ENV`, o da yoksa `development` | Olaydaki `environment` etiketi |
| `SENTRY_RELEASE` | `architect-studio@<SERVICE_VERSION>` | Olaydaki `release` alanı |

DSN biçimi `https://<public_key>@<host>[/<path>]/<project_id>` şeklindedir.
Endpoint `<scheme>://<host>[/<path>]/api/<project_id>/envelope/` olur. İstek
`POST` gövdesinde Sentry zarfını (envelope header, event item header, event JSON)
ve `X-Sentry-Auth: Sentry sentry_version=7, sentry_key=..., sentry_client=...`
başlığını taşır. DSN'de parola (`sentry_secret`) varsa başlığa eklenir.

## Maskeleme

Olay kurulmadan önce bağlam ve hata metni maskelenir:

- `logger.ts` kuralları: `password`, `token`, `accessToken`, `authorization`,
  `cookie`, `set-cookie`, `apiKey`, `secret`, `DATABASE_URL`, `APP_DATABASE_URL`
  ve `*_KEY` / `*_SECRET` / `*_TOKEN` / camelCase `...Password` / `...Token` /
  `...Secret` / `...Key` / `...Authorization` / `...Cookie` anahtarları
  `[Redacted]` olur.
- `@architect-studio/core` `redactSensitiveText`: ortam değişkenlerindeki hassas
  değerler ve kimlik bilgisi içeren `postgres://`, `mysql://`, `mongodb://`
  adresleri metinden silinir.

Hassas değerler hata mesajına yazılsa bile olay gövdesine girmez.

## Örnekleme

`SENTRY_SAMPLE_RATE` 0 ile 1 arasında bir sayıdır; varsayılan `1`'dir (tüm olaylar
gönderilir). `0.1` olayların yaklaşık %10'unu gönderir. Değer boşsa, sayı değilse
veya aralık dışındaysa `1` kullanılır. Örnekleme tekrar denetiminden önce yapılır;
elenen olay tekrar kaydına yazılmaz.

## Ağ hataları ve tekrar

- Gönderim başarısız olursa `captureError` asla reddetmez; istek yolu bozulmaz.
  Başarısız gönderim `observability_send_failed` alanıyla bir kez loglanır.
- Aynı hata aynı `requestId`, `jobId` veya `messageId` ile ikinci kez
  geldiğinde tekrar gönderilmez (10 dakika, sınırlı bellek).
- Gönderim 5 saniyelik `AbortSignal` ile sınırlıdır.

## Bağlama noktaları

| Nokta | Kaynak |
| --- | --- |
| HTTP işleyici 5xx yakalaması (`server.ts`) | `source: "http"` |
| `POST /api/reverse/jobs` arka plan işi hatası | `source: "reverse_job"` |
| Mail gönderim/şablon hatası (`mail/index.ts`, `server.ts`) | `source: "mail"` |
| `unhandledRejection`, `uncaughtException` | `installProcessErrorHandlers()`; modül yüklenince otomatik kurulur |

`createServer({ captureError })` test veya gömülü kullanım için raporlayıcıyı
değiştirebilir. `installProcessErrorHandlers()` tekrar çağrılırsa önceki
dinleyicileri kaldırır ve yeni çifti kurar.
