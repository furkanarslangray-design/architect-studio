import pathlib


def rep(path, old, new, count=1):
    file = pathlib.Path(path)
    text = file.read_text(encoding="utf-8")
    assert text.count(old) == count, (path, text.count(old), old[:70])
    file.write_text(text.replace(old, new), encoding="utf-8")


# --- http.ts: headers, CSP nonce -------------------------------------------------
rep(
    "packages/app/src/http.ts",
    'import { createHash } from "node:crypto";',
    'import { createHash, randomBytes } from "node:crypto";',
)
rep(
    "packages/app/src/http.ts",
    'import type { MessageKey } from "@architect-studio/core";',
    'import type { MessageKey } from "@architect-studio/core";\n\nimport { isProduction } from "./config";',
)
rep(
    "packages/app/src/http.ts",
    '''export function applySecurityHeaders(response: ServerResponse): void {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader("X-Frame-Options", "DENY");
}''',
    '''/**
 * JSON and streamed responses load nothing: no script, no style, no frame.
 * The pages override this with `pageCsp`, which adds their nonce.
 */
const CONTENT_SECURITY_POLICY =
  "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";

/**
 * The built-in pages are static HTML with one inline script. A per-response
 * nonce lets the script run without `unsafe-inline`, and `style-src` keeps
 * `unsafe-inline` because the markup carries `style` attributes.
 */
function pageCsp(nonce: string): string {
  return [
    "default-src 'none'",
    `script-src 'nonce-${nonce}'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "connect-src 'self'",
    "form-action 'self'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function applySecurityHeaders(response: ServerResponse): void {
  response.setHeader("Content-Security-Policy", CONTENT_SECURITY_POLICY);
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  // HSTS only where TLS is the real entry point; a dev box on http must not be
  // pinned. Render terminates TLS, so production is the only place for it.
  if (isProduction()) {
    response.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
}''',
)
rep(
    "packages/app/src/http.ts",
    '''/**
 * The built-in interface pages. They are static and self-contained: no
 * template engine, no assets, and never cached, so a deploy is visible at once.
 */
export function sendHtml(response: ServerResponse, status: number, body: string): void {
  response.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Length": String(Buffer.byteLength(body)),
    "Cache-Control": "no-store",
  });
  response.end(body);
}''',
    '''/**
 * The built-in interface pages. They are static and self-contained: no
 * template engine, no assets, and never cached, so a deploy is visible at once.
 * Every inline `<script>` gets the request's nonce, so the page needs no
 * `unsafe-inline`.
 */
export function sendHtml(response: ServerResponse, status: number, body: string): void {
  const nonce = randomBytes(16).toString("base64");
  const html = body.replace(/<script(?=[\\s>])/g, `<script nonce="${nonce}"`);
  response.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Length": String(Buffer.byteLength(html)),
    "Content-Security-Policy": pageCsp(nonce),
    "Cache-Control": "no-store",
  });
  response.end(html);
}''',
)

# --- server.ts: shared limiter, expensive limits, timeouts, canvas limits --------
path = pathlib.Path("packages/app/src/server.ts")
text = path.read_text(encoding="utf-8")
before = text
for needle in [
    'if (request.method === "POST" && request.url === "/api/reverse/jobs") {\n        enforceRateLimit(buckets, rateLimit, clientKey(request));',
    'if (request.method === "POST" && request.url === "/api/reverse") {\n        enforceRateLimit(buckets, rateLimit, clientKey(request));',
    'if (request.method === "POST" && routeMatches(pathname, "/api/sandbox")) {\n        enforceRateLimit(buckets, rateLimit, clientKey(request));',
    'if (request.method === "POST" && request.url === "/api/chat") {\n        enforceRateLimit(buckets, rateLimit, clientKey(request));',
    'if (request.method === "POST" && (request.url === "/api/generate" || request.url === "/api/preview")) {\n        enforceRateLimit(buckets, rateLimit, clientKey(request));',
]:
    assert text.count(needle) == 1, ("expensive", needle[:60], text.count(needle))
    text = text.replace(needle, needle.replace("enforceRateLimit(buckets, rateLimit, ", "await enforceRate(").replace("clientKey(request));", "clientKey(request), expensiveRateLimit);"))
text = text.replace("enforceRateLimit(buckets, rateLimit, ", "await enforceRate(")
assert text.count("await enforceRate(clientKey(request));") == 17, text.count("await enforceRate(clientKey(request));")
path.write_text(text, encoding="utf-8")
assert before != text

rep(
    "packages/app/src/server.ts",
    'import { createJobStore, type ReverseJob, type ReverseJobEvent } from "./jobs";',
    'import { createJobStore, type ReverseJob, type ReverseJobEvent } from "./jobs";\nimport { UPLOAD_LIMITS, assertCanvasLimits } from "./limits";',
)
rep(
    "packages/app/src/server.ts",
    '  /** Tenants whose `users` row is already known to exist in Postgres. */\n  const ensuredTenants = new Set<string>();',
    '''  /** Tenants whose `users` row is already known to exist in Postgres. */
  const ensuredTenants = new Set<string>();
  /**
   * One limiter for the whole deployment. With Postgres the counter lives in
   * the shared `rate_limit_hits` table, so a second instance does not double
   * the allowance; without Postgres the window is per process, which is only
   * correct for a single instance.
   */
  const sharedRateLimit =
    projectStore.kind === "postgres" ? projectStore.store.rateLimit.bind(projectStore.store) : undefined;
  /**
   * Model calls and repository scans cost the most; they get a tighter window.
   * It never exceeds the general limit, and a disabled limit (`0`) disables
   * both: one switch turns the whole limiter off for a test or a demo box.
   */
  const expensiveRateLimit = Math.min(
    rateLimit,
    numberFromEnv(process.env.RATE_LIMIT_EXPENSIVE_PER_MIN, 20),
  );
  const enforceRate = async (key: string, limit: number = rateLimit): Promise<void> => {
    if (!Number.isFinite(limit) || limit <= 0) return;
    if (sharedRateLimit) {
      try {
        const decision = await sharedRateLimit(key, limit, 60_000);
        if (decision.allowed) return;
        throw new HttpError(429, {
          key: "error.rateLimited",
          code: "rate_limited",
          headers: { "Retry-After": String(Math.max(1, Math.ceil(decision.retryAfterMs / 1000))) },
        });
      } catch (error) {
        // A briefly unreachable counter table must not fail the request: the
        // in-process window still refuses a burst, and the next call retries.
        if (error instanceof HttpError) throw error;
      }
    }
    enforceRateLimit(buckets, limit, key);
  };''',
)
rep(
    "packages/app/src/server.ts",
    '          const sanitized = sanitizeCanvasState(parsed.data);',
    '          assertCanvasLimits(parsed.data);\n          const sanitized = sanitizeCanvasState(parsed.data);',
    count=2,
)
rep(
    "packages/app/src/server.ts",
    '  server.on("close", () => {',
    '''  // A slow or silent client must not hold a socket: Node answers 408 once the
  // whole request (headers plus body) outlives these limits. The body reader
  // caps the size at `MAX_BODY_BYTES`; this caps the time.
  server.requestTimeout = UPLOAD_LIMITS.timeoutMs;
  server.headersTimeout = 15_000;
  server.keepAliveTimeout = 5_000;
  server.on("close", () => {''',
)

# --- db: shared counter table and store method ----------------------------------
rep(
    "packages/db/src/store.ts",
    '      return Boolean(rows[0]?.tenant);\n    },',
    '''      return Boolean(rows[0]?.tenant);
    },

    /**
     * One row per key and minute, incremented in the database. Two instances
     * therefore share one counter; an in-process map would let each spend the
     * whole limit. The window is fixed rather than sliding: one atomic upsert
     * per request, which Postgres can do, instead of a read-modify-write.
     */
    async rateLimit(key, limit, windowMs) {
      if (!Number.isFinite(limit) || limit <= 0) return { allowed: true, retryAfterMs: 0 };
      const seconds = Math.max(1, Math.round(windowMs / 1000));
      const rows = (await tenants.db.execute(sql`
        insert into rate_limit_hits (key, window_start, hits)
        values (${key}, to_timestamp(floor(extract(epoch from now()) / ${seconds}) * ${seconds}), 1)
        on conflict (key, window_start) do update set hits = rate_limit_hits.hits + 1
        returning hits,
          extract(epoch from window_start + make_interval(secs => ${seconds}))::double precision as reset_epoch
      `)) as unknown as Array<{ hits: number | string; reset_epoch: number | string }>;
      const row = rows[0];
      if (!row) return { allowed: true, retryAfterMs: 0 };
      // One request in two hundred sweeps finished windows; the table stays
      // small without a cron job.
      if (Number(row.hits) % 200 === 0) {
        void tenants.db
          .execute(sql`delete from rate_limit_hits where window_start < now() - interval '10 minutes'`)
          .catch(() => undefined);
      }
      return {
        allowed: Number(row.hits) <= limit,
        retryAfterMs: Math.max(0, Number(row.reset_epoch) * 1000 - Date.now()),
      };
    },''',
)
rep(
    "packages/db/src/types.ts",
    '''export interface TenantedStore {
  readonly mode: "postgres";
  readonly schemaVersion: number;
  /** Newest revisions kept per project. */
  readonly maxRevisions: number;
  forUser(userId: string): TenantProjectStore;
  /** True when any tenant owns the id; never returns the row itself. */
  projectExists(projectId: string): Promise<boolean>;
  /** Fails fast with the driver's message when the database is unreachable. */
  ready(): Promise<void>;
  close(): Promise<void>;
}''',
    '''/** One shared rate limit answer: allowed, and how long until the window resets. */
export interface RateLimitDecision {
  allowed: boolean;
  retryAfterMs: number;
}

export interface TenantedStore {
  readonly mode: "postgres";
  readonly schemaVersion: number;
  /** Newest revisions kept per project. */
  readonly maxRevisions: number;
  forUser(userId: string): TenantProjectStore;
  /** True when any tenant owns the id; never returns the row itself. */
  projectExists(projectId: string): Promise<boolean>;
  /**
   * Counts one request in a table every instance shares, so two processes
   * cannot each spend the whole limit. Fixed one-minute window.
   */
  rateLimit(key: string, limit: number, windowMs: number): Promise<RateLimitDecision>;
  /** Fails fast with the driver's message when the database is unreachable. */
  ready(): Promise<void>;
  close(): Promise<void>;
}''',
)
rep(
    "packages/db/src/index.ts",
    '  Plan,\n  UserBillingState,\n} from "./types";',
    '  Plan,\n  RateLimitDecision,\n  UserBillingState,\n} from "./types";',
)

# --- docs and map -----------------------------------------------------------------
rep(
    "docs/guides/launch-checklist.md",
    '''- [ ] Rate limit çoklu instance testi: bellek yerine paylaşılan depo (DB/Redis) ya da tek instance kısıtı açıkça belgeli ve testli
- [ ] WAF/DDoS katmanı testi: önünde bir katman (Cloudflare vb.) var ya da sınır açıkça belgeli
- [ ] Yüklenen paket taraması: dosya türü/ boyut doğrulama testi ya da kabul edilen sınır açıkça belgeli
- [ ] Güvenlik başlıkları (CSP, X-Content-Type-Options, HSTS) prod yanıtlarında testle doğrulandı''',
    '''- [ ] Rate limit çoklu instance testi: sayaç artık Postgres'teki `rate_limit_hits` tablosunda (`0010_rate_limit.sql`), atomik artırma. İki süreç aynı pencereyi paylaşır; Postgres yoksa bellek içi sayaç kalır ve bu tek instance demektir. Canlıda bir kez doğrulanacak.
- [ ] WAF/DDoS: **Render ücretsiz planında WAF yok.** Render planı yükseltilene kadar koruma kod tarafı tedbirlerle sınırlı: 256 KB gövde üst sınırı (`413 payload_too_large`), `requestTimeout` 30 sn + `headersTimeout` 15 sn, pahalı uçlarda (`/api/chat`, `/api/generate`, `/api/reverse`, `/api/reverse/jobs`, `/api/sandbox`) `RATE_LIMIT_EXPENSIVE_PER_MIN` (varsayılan 20) ile sıkı limit, tüm yanıtlarda güvenlik başlıkları.
- [ ] Yüklenen paket taraması: servis arşiv yüklemesi kabul etmez. Kullanıcı girdisi tuval JSON'u ve tersine mühendislik yoludur. `limits.ts` S4 diliyle sınırlar (5.000 giriş, 1 MB/giriş, 512 MiB, 30 sn), yol kaçışı ve mutlak yolu `invalid_name` ile reddeder, aşımda `413 too_many_files` / `payload_too_large` döner. Yol okuma `reverse-guard.ts` allowlist'inden geçer (symlink ve `..` çözümlenir).
- [x] Güvenlik başlıkları: `Content-Security-Policy` (sayfalarda nonce'lı `script-src`, JSON'da `default-src 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Permissions-Policy`, prod'da `Strict-Transport-Security`. Test: `packages/app/tests/security.test.ts`''',
)
rep(
    "AGENTS.md",
    '| `http.ts` | Gövde okuma, JSON/HTML yanıtı, güvenlik başlıkları, boyut sınırı | HTTP yanıtı/başlığı değişince |',
    '''| `http.ts` | Gövde okuma, JSON/HTML yanıtı, güvenlik başlıkları (CSP + sayfa başına nonce, `nosniff`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`; HSTS yalnız prod), boyut sınırı (`MAX_BODY_BYTES` 256 KB), bellek içi kayan pencere sayacı | HTTP yanıtı/başlığı değişince |
| `limits.ts` | Yükleme sınırları S4 ile aynı dilde (5.000 giriş, 1 MB/giriş, 512 MiB, 30 sn) ve tuval kaydı doğrulaması: giriş sayısı, boyut, yol kaçışı/mutlak yol (`invalid_name`), aşımda `413`; `security.test.ts` | Tuval kaydı veya sınır değeri değişince |''',
)
rep(
    "AGENTS.md",
    '| `server.ts` | Tüm HTTP uçları (`/api/me`, `/api/credits`, `/api/workspaces`, tuval, ...), ekran sayfaları (`/giris`, `/workspace`, `/hesap/plan`, `/hesap/ayarlar`, `/canvas`), yönlendirme, `APP_VERSION`, hız sınırı | Uç, sayfa veya sunucu davranışı |',
    '| `server.ts` | Tüm HTTP uçları (`/api/me`, `/api/credits`, `/api/workspaces`, tuval, ...), ekran sayfaları (`/giris`, `/workspace`, `/hesap/plan`, `/hesap/ayarlar`, `/canvas`), yönlendirme, `APP_VERSION`, hız sınırı (Postgres\'te `rate_limit_hits` tablosu üzerinden paylaşımlı; pahalı uçlarda `RATE_LIMIT_EXPENSIVE_PER_MIN`), istek `requestTimeout`/`headersTimeout` | Uç, sayfa veya sunucu davranışı |',
)
print("applied")
