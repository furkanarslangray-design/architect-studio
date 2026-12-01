/**
 * Personal API keys: `arch_live_` + 32 random bytes in unpadded base64url.
 *
 * The plaintext token exists exactly once, in the response that issues it. Only
 * `sha256` hex and a 12-character prefix reach storage, so a database dump gives
 * an attacker nothing usable and an operator can still tell two keys apart.
 */

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const API_KEY_PREFIX = "arch_live_";
export const API_KEY_BYTES = 32;
/** `arch_live_` (10 chars) + 43 base64url chars for 32 bytes. */
export const API_KEY_PATTERN = /^arch_live_[A-Za-z0-9_-]{43}$/;
/** Stored with the key so a human can identify it without the secret. */
export const API_KEY_PREFIX_LENGTH = 12;
/** A hot key is written at most once per minute, not once per request. */
export const API_KEY_LAST_USED_TTL_MS = 60_000;

export interface IssuedApiKey {
  /** The only time the plaintext exists; never persisted, never logged. */
  token: string;
  prefix: string;
  tokenHash: string;
}

export function hashApiKey(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function issueApiKey(): IssuedApiKey {
  const token = `${API_KEY_PREFIX}${randomBytes(API_KEY_BYTES).toString("base64url")}`;
  return { token, prefix: token.slice(0, API_KEY_PREFIX_LENGTH), tokenHash: hashApiKey(token) };
}

export function isApiKeyFormat(value: string): boolean {
  return API_KEY_PATTERN.test(value);
}

export function apiKeyPrefix(token: string): string {
  return token.slice(0, API_KEY_PREFIX_LENGTH);
}

/** Safe for logs and support replies: enough to identify, useless to replay. */
export function redactApiKey(token: string): string {
  if (token.length <= API_KEY_PREFIX_LENGTH) return `${API_KEY_PREFIX}…`;
  return `${token.slice(0, API_KEY_PREFIX_LENGTH)}…${token.slice(-4)}`;
}

/**
 * Constant-time check of a presented token against a stored hash. A malformed
 * or non-hex stored hash fails closed instead of throwing.
 */
export function verifyApiKey(token: string, storedHash: string): boolean {
  if (!isApiKeyFormat(token)) return false;
  const expected = Buffer.from(storedHash, "hex");
  const actual = Buffer.from(hashApiKey(token), "hex");
  if (expected.length !== actual.length || expected.length === 0) return false;
  return timingSafeEqual(expected, actual);
}

export interface LastUsedTracker {
  /** True when `keyId` has not been written within the TTL. */
  shouldWrite(keyId: string): boolean;
  /** Forget a key (rotation, revoke) so its next use writes again. */
  forget(keyId: string): void;
  readonly size: number;
}

/**
 * Bounds `last_used_at` writes to one per key per minute. The map is capped so a
 * flood of distinct key ids cannot grow it without limit.
 */
export function createLastUsedTracker(options: { now?: () => number; ttlMs?: number; max?: number } = {}): LastUsedTracker {
  const now = options.now ?? Date.now;
  const ttlMs = Math.max(0, options.ttlMs ?? API_KEY_LAST_USED_TTL_MS);
  const max = Math.max(1, options.max ?? 10_000);
  const seen = new Map<string, number>();

  return {
    shouldWrite(keyId) {
      const at = now();
      const last = seen.get(keyId);
      if (last !== undefined && at - last < ttlMs) return false;
      if (seen.size >= max) {
        // Oldest-first eviction keeps the map bounded; it only costs one extra write.
        const oldest = seen.keys().next();
        if (!oldest.done) seen.delete(oldest.value);
      }
      seen.set(keyId, at);
      return true;
    },
    forget(keyId) {
      seen.delete(keyId);
    },
    get size() {
      return seen.size;
    },
  };
}
