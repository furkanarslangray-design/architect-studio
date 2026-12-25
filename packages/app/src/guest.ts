/**
 * Guest sessions for the open canvas.
 *
 * A visitor without an account gets an anonymous id in a signed cookie
 * (`architect_guest`). The cookie carries no account and grants no tenant
 * access: `authenticator.resolve` never reads it, so protected routes keep
 * answering 401. Its only job is to identify one browser's temporary canvas.
 *
 * The value is `<id>.<expiresAtMs>.<signature>`; the signature is an HMAC
 * with its own label over the same `SESSION_SECRET` used for accounts, so a
 * session cookie can never be replayed as a guest cookie or the other way
 * around. Nothing is stored on the server.
 */

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";

import { parseCookies } from "./sessions";

export const GUEST_COOKIE = "architect_guest";
export const GUEST_TTL_MS = 24 * 60 * 60 * 1000;
const ID_BYTES = 16;

export interface GuestSession {
  guestId: string;
  expiresAt: string;
}

export interface GuestService {
  readonly cookieName: string;
  /** Creates a new guest id and the `Set-Cookie` value for it. */
  issue(): GuestSession & { cookie: string };
  /** Resolves a valid, unexpired guest cookie; undefined otherwise. */
  resolve(request: Pick<IncomingMessage, "headers">): GuestSession | undefined;
  /** Reuses the current guest or issues a new one. */
  ensure(request: Pick<IncomingMessage, "headers">): { guest: GuestSession; cookie?: string };
  clearCookie(): string;
}

export interface GuestServiceOptions {
  /** `SESSION_SECRET`; without one a random per-process secret is used. */
  secret?: string;
  /** Cookie `Secure`: on in production and behind a public issuer. */
  secure?: boolean;
  ttlMs?: number;
  now?: () => Date;
}

function sign(secret: string, id: string, expiresAtMs: number): string {
  return createHmac("sha256", secret).update(`guest:${id}:${expiresAtMs}`).digest("base64url");
}

function same(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function createGuestService(options: GuestServiceOptions = {}): GuestService {
  const secret = options.secret?.trim() || process.env.SESSION_SECRET?.trim() || randomBytes(32).toString("base64url");
  const secure = options.secure ?? false;
  const ttlMs = options.ttlMs ?? GUEST_TTL_MS;
  const now = options.now ?? (() => new Date());

  const attributes = (maxAgeSeconds: number): string =>
    `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure ? "; Secure" : ""}`;

  function issue(): GuestSession & { cookie: string } {
    const id = randomBytes(ID_BYTES).toString("hex");
    const expiresAtMs = now().getTime() + ttlMs;
    const expiresAt = new Date(expiresAtMs).toISOString();
    const value = `${id}.${expiresAtMs}.${sign(secret, id, expiresAtMs)}`;
    return {
      guestId: id,
      expiresAt,
      cookie: `${GUEST_COOKIE}=${encodeURIComponent(value)}; ${attributes(Math.floor(ttlMs / 1000))}`,
    };
  }

  function resolve(request: Pick<IncomingMessage, "headers">): GuestSession | undefined {
    const header = request.headers.cookie;
    const raw = parseCookies(Array.isArray(header) ? header[0] : header).get(GUEST_COOKIE);
    if (!raw) return undefined;
    const parts = raw.split(".");
    if (parts.length !== 3) return undefined;
    const [id, expiresRaw, signature] = parts;
    if (!id || !expiresRaw || !signature) return undefined;
    const expiresAtMs = Number(expiresRaw);
    if (!Number.isFinite(expiresAtMs) || expiresAtMs <= now().getTime()) return undefined;
    // A tampered cookie is simply not a guest; nothing is written for it.
    return same(signature, sign(secret, id, expiresAtMs))
      ? { guestId: id, expiresAt: new Date(expiresAtMs).toISOString() }
      : undefined;
  }

  return {
    cookieName: GUEST_COOKIE,
    issue,
    resolve,
    ensure(request) {
      const current = resolve(request);
      if (current) return { guest: current };
      const created = issue();
      return { guest: { guestId: created.guestId, expiresAt: created.expiresAt }, cookie: created.cookie };
    },
    clearCookie() {
      return `${GUEST_COOKIE}=; ${attributes(0)}`;
    },
  };
}
