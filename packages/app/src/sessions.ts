/**
 * Accounts and browser sessions: one place that signs a user in and one place
 * that turns a request into that user.
 *
 * Cookies are signed with their own secret (`SESSION_SECRET`), separate from the
 * API key pepper and from OAuth signing, so rotating one never invalidates the
 * other. Only a SHA-256 of the session token is stored: a database dump cannot
 * be replayed as a session. The CSRF token is derived from the same token with
 * the same secret, so `/api/me` can return it without a second column, and a
 * request from another origin cannot guess it.
 */

import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";

import type { AuthStore, SessionRecord } from "@architect-studio/db";

export const SESSION_COOKIE = "architect_session";
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const TOKEN_BYTES = 32;

export interface SessionContext {
  sessionId: string;
  userId: string;
  expiresAt: string;
  /** Sent back by the client in `X-CSRF-Token` on every state-changing request. */
  csrfToken: string;
}

export interface IssuedSession extends SessionContext {
  /** Value for `Set-Cookie`. */
  cookie: string;
}

export interface SessionService {
  readonly cookieName: string;
  /** True when the process has a real secret; false for the per-process demo key. */
  readonly persistentSecret: boolean;
  create(userId: string): Promise<IssuedSession>;
  resolve(request: Pick<IncomingMessage, "headers">): Promise<SessionContext | undefined>;
  /** Revokes one session by its id; false when it was already gone. */
  revoke(sessionId: string): Promise<boolean>;
  revokeRequest(request: Pick<IncomingMessage, "headers">): Promise<boolean>;
  /** `Set-Cookie` that removes the browser cookie. */
  clearCookie(): string;
}

export interface SessionServiceOptions {
  store: AuthStore;
  /** `SESSION_SECRET`. Without one a random per-process secret is used. */
  secret?: string;
  /** Cookie `Secure`: on in production and behind a public issuer. */
  secure?: boolean;
  ttlMs?: number;
  now?: () => Date;
}

/**
 * Parses a `Cookie` header into a Map.
 *
 * A Map, not an object: the names come from the request, and writing
 * `cookies[name]` would let a `__proto__` name write to the prototype chain.
 * A Map has no property names to pollute.
 */
export function parseCookies(header: string | undefined): Map<string, string> {
  const cookies = new Map<string, string>();
  for (const part of (header ?? "").split(";")) {
    const index = part.indexOf("=");
    if (index <= 0) continue;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!name) continue;
    try {
      cookies.set(name, decodeURIComponent(value));
    } catch {
      // A malformed percent-encoding is not a cookie: ignore it, never throw.
      cookies.set(name, value);
    }
  }
  return cookies;
}

function digest(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function csrfFor(secret: string, token: string): string {
  return createHmac("sha256", secret)
    .update(`csrf:${token}`)
    .digest("base64url")
    .slice(0, 32);
}

function sign(secret: string, token: string): string {
  return createHmac("sha256", secret).update(`session:${token}`).digest("base64url");
}

/** Constant-time string compare that also refuses different lengths. */
export function tokensEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function createSessionService(options: SessionServiceOptions): SessionService {
  const store = options.store;
  const envSecret = options.secret?.trim() || process.env.SESSION_SECRET?.trim();
  const secret = envSecret || randomBytes(32).toString("base64url");
  const now = options.now ?? (() => new Date());
  const ttlMs = options.ttlMs ?? SESSION_TTL_MS;
  const secure = options.secure ?? false;
  const cookieName = SESSION_COOKIE;

  const attributes = (maxAgeSeconds: number): string =>
    `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure ? "; Secure" : ""}`;

  function readToken(request: Pick<IncomingMessage, "headers">): string | undefined {
    // `headers.cookie` is a string; indexing it would read the first character.
    const header = request.headers.cookie;
    const cookie = parseCookies(Array.isArray(header) ? header[0] : header);
    const value = cookie.get(cookieName);
    if (!value) return undefined;
    const dot = value.lastIndexOf(".");
    if (dot <= 0) return undefined;
    const token = value.slice(0, dot);
    const signature = value.slice(dot + 1);
    if (!token || !signature) return undefined;
    // A tampered cookie is simply not a session; nothing is written for it.
    return tokensEqual(signature, sign(secret, token)) ? token : undefined;
  }

  async function contextFrom(token: string): Promise<SessionContext | undefined> {
    const record = await store.getSessionByHash(digest(token));
    if (!record || record.revokedAt) return undefined;
    if (Date.parse(record.expiresAt) <= now().getTime()) return undefined;
    return {
      sessionId: record.id,
      userId: record.userId,
      expiresAt: record.expiresAt,
      csrfToken: csrfFor(secret, token),
    };
  }

  return {
    cookieName,
    persistentSecret: Boolean(envSecret),

    async create(userId) {
      const token = randomBytes(TOKEN_BYTES).toString("base64url");
      const csrfToken = csrfFor(secret, token);
      const createdAt = now();
      const expiresAt = new Date(createdAt.getTime() + ttlMs).toISOString();
      const record: SessionRecord = {
        id: randomBytes(16).toString("hex"),
        userId,
        tokenHash: digest(token),
        createdAt: createdAt.toISOString(),
        expiresAt,
        revokedAt: null,
      };
      await store.saveSession(record);
      return {
        sessionId: record.id,
        userId,
        expiresAt,
        csrfToken,
        cookie: `${cookieName}=${encodeURIComponent(`${token}.${sign(secret, token)}`)}; ${attributes(Math.floor(ttlMs / 1000))}`,
      };
    },

    async resolve(request) {
      const token = readToken(request);
      return token ? contextFrom(token) : undefined;
    },

    async revoke(sessionId) {
      return store.revokeSession(sessionId, now().toISOString());
    },

    async revokeRequest(request) {
      const token = readToken(request);
      if (!token) return false;
      const context = await contextFrom(token);
      return context ? store.revokeSession(context.sessionId, now().toISOString()) : false;
    },

    clearCookie() {
      return `${cookieName}=; ${attributes(0)}`;
    },
  };
}

