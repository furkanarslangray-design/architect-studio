# Loglama (logging)

Süreç günlükleri `packages/app/src/logger.ts` içinde pino ile üretilir. Her satır tek bir JSON
nesnesidir ve senkron olarak stdout'a yazılır; log toplayıcı cümleyi tahmin etmeden alanları
indeksleyebilir. `pino-pretty` kurulu değildir ve eklenmez; üretimde çıktı JSON'dur.

## Seviye (`LOG_LEVEL`)

`LOG_LEVEL` açıkça verilirse o kullanılır. Verilmezse:

| Ortam (`NODE_ENV`) | Varsayılan seviye |
| --- | --- |
| `test` | `silent` |
| `development` | `debug` |
| diğer (üretim) | `info` |

Testler ortam değişkenine bağlı olarak sessiz kalır; test çıktıya bağımlı olmaz.

## Temel alanlar ve istek bağlamı

Her satırda şu alanlar bulunur: `service` (`architect-studio`), `env`, `version`
(`SERVICE_VERSION`, sürümle birlikte güncellenir), `pid`.

HTTP isteğinde `x-request-id` başlığı okunur; yoksa `randomUUID()` üretilir. Aynı değer her
yanıtta `x-request-id` başlığıyla geri verilir ve isteğe ait child logger'a
`logger.child({ requestId })` ile bağlanır. Başarısız istek işleyicide tek kez loglanır; satırda
pino `err`, `code` ve `status` alanları vardır (5xx `error`, 4xx `warn`).

HTTP dışı işler kendi kimliğini taşır:

| İş | Alan |
| --- | --- |
| Tersine mühendislik işi (`jobs.ts`) | `jobId` (oluşturma, bitiş, hata) |
| Kuyruk bekleme/zaman aşımı (`reverse-queue.ts`) | `jobId`, `code` (`reverse_busy` / `reverse_timeout`) |
| Posta gönderimi (`mail/index.ts`) | `messageId` (hata loglarında yalnız şablon ve kod) |

## Maskeleme (`redact`)

Pino `redact` yolları bilinen adları ve başlıkları maskeler: `password`, `token`,
`accessToken`, `refreshToken`, `authorization`, `cookie`, `set-cookie`, `apiKey`, `secret`,
`DATABASE_URL`, `APP_DATABASE_URL` ve iç içe/başlık yolları. Ayrıca log biçimleyici her
derinlikte `*_KEY`, `*_SECRET`, `*_TOKEN` son ekli ve camelCase `Password`/`Token`/`Secret`/`Key`/
`Authorization`/`Cookie` sonlu anahtarları `[Redacted]` yapar. Maske değeri asla log satırına
yazılmaz.

Model sağlayıcı anahtarı (`llm.ts`) yalnız istekle gelen BYOK değeridir; süreçte saklanmaz ve
loglanmaz.

## Kapanış

Sunucu kapanırken (`server.on("close")`) `flushLogger()` çağrılır; tamponda kalan satırlar
çıkar. `flushLogger(logger)` testlerde özel bir logger ile de kullanılabilir.
