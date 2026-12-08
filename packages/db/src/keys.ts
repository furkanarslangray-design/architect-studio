/**
 * Personal API keys: `arch_live_` + 32 random bytes in unpadded base64url.
 *
 * The plaintext token exists exactly once, in the response that issues it. Only
 * a scrypt digest and a 12-character prefix reach storage, so a database dump
 * gives an attacker nothing usable and an operator can still tell two keys
 * apart. The digest is deterministic: its salt is derived from the prefix with
 * HKDF, so keys can be looked up by digest and verification needs no extra
 * column. HKDF (not a plain hash) keeps the derivation a KDF even though the
 * salt material is public.
 */

import { hkdfSync, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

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

const HASH_SCHEME = "scrypt";
const HASH_N = 8192;
const HASH_R = 8;
const HASH_P = 1;
const HASH_KEY_BYTES = 32;
const HASH_MAX_MEM = 64 * 1024 * 1024;
const SALT_LABEL = "architect-studio/api-key/v1";

/** Deterministic per-key salt: the public 12-character prefix, domain-separated. */
function keySalt(token: string): Buffer {
  const prefix = token.slice(0, API_KEY_PREFIX_LENGTH);
  return Buffer.from(hkdfSync("sha256", prefix, Buffer.from(SALT_LABEL), Buffer.alloc(0), HASH_KEY_BYTES));
}

/**
 * A deliberately slow digest. API keys carry 256 bits of entropy, so the cost
 * is not about guessing the token — it is about making a stolen digest set
 * expensive to attack at all, and about keeping a fast-hash shape out of the
 * codebase.
 */
export function hashApiKey(token: string): string {
  const salt = keySalt(token);
  const digest = scryptSync(token, salt, HASH_KEY_BYTES, {
    N: HASH_N,
    r: HASH_R,
    p: HASH_P,
    maxmem: HASH_MAX_MEM,
  });
  return `${HASH_SCHEME}$${HASH_N}$${HASH_R}$${HASH_P}$${salt.toString("hex")}$${digest.toString("hex")}`;
}

interface ParsedKeyHash {
  n: number;
  r: number;
  p: number;
  salt: Buffer;
  digest: Buffer;
}

function parseKeyHash(stored: string): ParsedKeyHash | undefined {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== HASH_SCHEME) return undefined;
  const [, rawN, rawR, rawP, rawSalt, rawDigest] = parts;
  const n = Number(rawN);
  const r = Number(rawR);
  const p = Number(rawP);
  // Bounds keep a corrupted row from asking for unbounded work.
  if (!Number.isSafeInteger(n) || n < 1024 || n > 1 << 20) return undefined;
  if (!Number.isSafeInteger(r) || r < 1 || r > 32) return undefined;
  if (!Number.isSafeInteger(p) || p < 1 || p > 16) return undefined;
  if (!/^[0-9a-f]{64}$/.test(rawSalt) || !/^[0-9a-f]{64}$/.test(rawDigest)) return undefined;
  return { n, r, p, salt: Buffer.from(rawSalt, "hex"), digest: Buffer.from(rawDigest, "hex") };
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
  const parsed = parseKeyHash(storedHash);
  if (!parsed) return false;
  const actual = scryptSync(token, parsed.salt, HASH_KEY_BYTES, {
    N: parsed.n,
    r: parsed.r,
    p: parsed.p,
    maxmem: HASH_MAX_MEM,
  });
  return actual.length === parsed.digest.length && timingSafeEqual(parsed.digest, actual);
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
