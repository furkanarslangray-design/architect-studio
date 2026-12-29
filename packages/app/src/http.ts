import { createHash, randomBytes } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { MessageKey } from "@architect-studio/core";

import { isProduction } from "./config";

export const MAX_BODY_BYTES = 256 * 1024;

export function numberFromEnv(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export interface HttpErrorOptions {
  key?: MessageKey;
  vars?: Record<string, string | number>;
  code?: string;
  headers?: Record<string, string>;
  /** Plain message used when no i18n key applies (auth and OAuth errors). */
  message?: string;
}

export class HttpError extends Error {
  readonly key?: MessageKey;
  readonly vars: Record<string, string | number>;
  readonly code: string;
  readonly headers: Record<string, string>;

  constructor(
    readonly status: number,
    options: HttpErrorOptions = {},
  ) {
    super(options.message ?? options.key ?? "HTTP error");
    this.name = "HttpError";
    this.key = options.key;
    this.vars = options.vars ?? {};
    this.code = options.code ?? "error";
    this.headers = options.headers ?? {};
  }
}

async function readTextBody(request: IncomingMessage, maxBytes: number = MAX_BODY_BYTES): Promise<string> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > maxBytes) {
      throw new HttpError(413, { key: "error.payloadTooLarge", code: "payload_too_large" });
    }
    chunks.push(buffer);
  }
  return chunks.length === 0 ? "" : Buffer.concat(chunks).toString("utf8");
}

/**
 * The untouched request body. Signatures are computed over the bytes that were
 * sent, so a webhook must never go through JSON.parse/stringify first.
 */
export async function readRawBody(
  request: IncomingMessage,
  maxBytes: number = MAX_BODY_BYTES,
): Promise<string> {
  return readTextBody(request, maxBytes);
}

/** `application/x-www-form-urlencoded`, as used by the OAuth token endpoint. */
export async function readFormBody(request: IncomingMessage): Promise<Record<string, string>> {
  const raw = await readTextBody(request);
  if (!raw) return {};
  return Object.fromEntries(new URLSearchParams(raw));
}

export async function readJsonBody(request: IncomingMessage): Promise<Record<string, unknown>> {
  const raw = await readTextBody(request);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    throw new HttpError(400, { key: "error.invalidJson", code: "invalid_json" });
  }
}

/**
 * JSON and streamed responses load nothing: no script, no style, no frame.
 * The pages override this with `pageCsp`, which adds their nonce.
 */
const CONTENT_SECURITY_POLICY =
  "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";

/**
 * The built-in pages are static HTML with one inline script and one inline
 * stylesheet. A per-response nonce lets both run without `unsafe-inline`; the
 * markup carries no `style` attributes (layout utilities replaced them).
 */
function pageCsp(nonce: string): string {
  return [
    "default-src 'none'",
    `script-src 'nonce-${nonce}'`,
    `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' data: blob:",
    "manifest-src 'self'",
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
}

export function sendJson(
  response: ServerResponse,
  status: number,
  payload: unknown,
  headers: Record<string, string> = {},
): void {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": String(Buffer.byteLength(body)),
    "Cache-Control": "no-store",
    ...headers,
  });
  response.end(body);
}

/**
 * The built-in interface pages. They are static and self-contained: no
 * template engine, no assets, and never cached, so a deploy is visible at once.
 * Every inline `<script>` gets the request's nonce, so the page needs no
 * `unsafe-inline`.
 */
export function sendHtml(response: ServerResponse, status: number, body: string): void {
  const nonce = randomBytes(16).toString("base64");
  // The nonce is 16 bytes from the CSPRNG, base64 encoded, and never
  // leaves this function: it cannot be attacker controlled.
  const html = body
    // nosemgrep: javascript.lang.security.audit.unknown-value-with-script-tag.unknown-value-with-script-tag
    .replace(/<script(?=[\s>])/g, `<script nonce="${nonce}"`)
    .replace(/<style(?=[\s>])/g, `<style nonce="${nonce}"`);
  response.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Length": String(Buffer.byteLength(html)),
    "Content-Security-Policy": pageCsp(nonce),
    "Cache-Control": "no-store",
  });
  response.end(html);
}

/** Trusted proxy hops from the right of `X-Forwarded-For` (default 1: Render). */
export function trustProxyHops(env: NodeJS.ProcessEnv = process.env): number {
  const parsed = Number(env.TRUST_PROXY_HOPS ?? "1");
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(Math.floor(parsed), 10);
}

function headerValue(header: string | string[] | undefined): string | undefined {
  return (Array.isArray(header) ? header[0] : header)?.trim();
}

/**
 * The caller's address. Behind a reverse proxy the socket address is the
 * proxy's, so `TRUST_PROXY=1` reads `X-Forwarded-For` from the right: the
 * client-supplied entries on the left are ignored, and only the hop appended by
 * the trusted proxy (default 1, Render) is taken. `CF-Connecting-IP` is used
 * only when a trusted proxy chain exists, so a direct client cannot inject it.
 */
export function resolveClientAddress(
  remoteAddress: string | undefined,
  headers: IncomingMessage["headers"],
  env: NodeJS.ProcessEnv = process.env,
): string {
  if (env.TRUST_PROXY?.trim() !== "1") return remoteAddress ?? "unknown";
  const hops = trustProxyHops(env);
  const forwarded = (headerValue(headers["x-forwarded-for"]) ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  const cfAddress = headerValue(headers["cf-connecting-ip"]);
  if (cfAddress && forwarded.length >= hops) return cfAddress;
  if (forwarded.length > 0) return forwarded[Math.max(0, forwarded.length - hops)] ?? remoteAddress ?? "unknown";
  return remoteAddress ?? "unknown";
}

function clientAddress(request: IncomingMessage): string {
  return resolveClientAddress(request.socket.remoteAddress, request.headers);
}

/**
 * The address, plus a short hash of the bearer token when one is present: the
 * limit applies to one key, not to every key behind the same NAT. The token
 * itself never enters the map.
 */
export function clientKey(request: IncomingMessage): string {
  const address = clientAddress(request);
  const authorization = request.headers.authorization;
  if (typeof authorization !== "string" || !authorization.trim()) return address;
  const digest = createHash("sha256").update(authorization).digest("hex").slice(0, 16);
  return `${address}:${digest}`;
}

/** One minute of request timestamps per key; see `enforceRateLimit`. */
export type RateLimitBuckets = Map<string, number[]>;
const RATE_WINDOW_MS = 60_000;
/** Hard cap on distinct keys kept by the in-process limiter. */
export const RATE_LIMIT_BUCKET_CAP = 2_000;

/** Hard cap for the server's set of tenants known to exist in Postgres. */
export const ENSURED_TENANTS_CAP = 2_000;

/** Adds `value` at the newest position and drops the oldest entries past `cap`. */
export function addBounded<T>(set: Set<T>, value: T, cap: number = ENSURED_TENANTS_CAP): void {
  set.delete(value);
  set.add(value);
  while (set.size > cap) {
    const oldest = set.values().next();
    if (oldest.done) break;
    set.delete(oldest.value);
  }
}

/** Drops keys whose newest hit is older than the window; returns the new size. */
export function sweepRateLimitBuckets(
  buckets: RateLimitBuckets,
  now: number = Date.now(),
  cap: number = RATE_LIMIT_BUCKET_CAP,
): number {
  for (const [key, timestamps] of buckets) {
    const newest = timestamps[timestamps.length - 1];
    if (newest === undefined || newest <= now - RATE_WINDOW_MS) buckets.delete(key);
  }
  while (buckets.size > cap) {
    const oldest = buckets.keys().next();
    if (oldest.done) break;
    buckets.delete(oldest.value);
  }
  return buckets.size;
}

export { RATE_WINDOW_MS };

/**
 * Sliding window: the eleventh request inside any 60-second window is refused.
 * A fixed window lets a caller send twice the limit around the boundary, so the
 * timestamps are kept and pruned instead of reset by a clock tick.
 */
export function enforceRateLimit(
  buckets: RateLimitBuckets,
  limit: number,
  key: string,
  now: number = Date.now(),
): void {
  if (!Number.isFinite(limit) || limit <= 0) return;
  const recent = (buckets.get(key) ?? []).filter((at) => at > now - RATE_WINDOW_MS);
  if (recent.length >= limit) {
    const retryAfter = Math.max(1, Math.ceil((recent[0] + RATE_WINDOW_MS - now) / 1000));
    buckets.set(key, recent);
    throw new HttpError(429, {
      key: "error.rateLimited",
      code: "rate_limited",
      headers: { "Retry-After": String(retryAfter) },
    });
  }
  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > RATE_LIMIT_BUCKET_CAP) sweepRateLimitBuckets(buckets, now);
}
