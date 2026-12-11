/**
 * Password digests for account sign-in.
 *
 * The format is the one the API keys already use — `scrypt$N$r$p$salt$digest` —
 * so the repository has a single storage shape for a secret and one parser to
 * audit. The salt is random per password (an API key is deterministic because it
 * is looked up by digest; a password never is), and verification is a
 * constant-time compare that fails closed on a malformed row.
 */

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const PASSWORD_SCHEME = "scrypt";
export const PASSWORD_N = 8192;
export const PASSWORD_R = 8;
export const PASSWORD_P = 1;
export const PASSWORD_SALT_BYTES = 16;
export const PASSWORD_KEY_BYTES = 32;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 200;
const HASH_MAX_MEM = 64 * 1024 * 1024;

/** `scrypt$8192$8$1$<hex salt>$<hex digest>` */
export function hashPassword(password: string): string {
  const salt = randomBytes(PASSWORD_SALT_BYTES);
  const digest = scryptSync(password, salt, PASSWORD_KEY_BYTES, {
    N: PASSWORD_N,
    r: PASSWORD_R,
    p: PASSWORD_P,
    maxmem: HASH_MAX_MEM,
  });
  return `${PASSWORD_SCHEME}$${PASSWORD_N}$${PASSWORD_R}$${PASSWORD_P}$${salt.toString("hex")}$${digest.toString("hex")}`;
}

interface ParsedPasswordHash {
  n: number;
  r: number;
  p: number;
  salt: Buffer;
  digest: Buffer;
}

function parsePasswordHash(stored: string): ParsedPasswordHash | undefined {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== PASSWORD_SCHEME) return undefined;
  const [, rawN, rawR, rawP, rawSalt, rawDigest] = parts;
  const n = Number(rawN);
  const r = Number(rawR);
  const p = Number(rawP);
  // Bounds keep a corrupted row from asking for unbounded work.
  if (!Number.isSafeInteger(n) || n < 1024 || n > 1 << 20) return undefined;
  if (!Number.isSafeInteger(r) || r < 1 || r > 32) return undefined;
  if (!Number.isSafeInteger(p) || p < 1 || p > 16) return undefined;
  if (!/^[0-9a-f]{16,128}$/.test(rawSalt) || rawSalt.length % 2 !== 0) return undefined;
  if (!/^[0-9a-f]{64}$/.test(rawDigest)) return undefined;
  return { n, r, p, salt: Buffer.from(rawSalt, "hex"), digest: Buffer.from(rawDigest, "hex") };
}

/** True only for a password that matches the stored digest; a bad row is false. */
export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash) return false;
  const parsed = parsePasswordHash(storedHash);
  if (!parsed) return false;
  const actual = scryptSync(password, parsed.salt, PASSWORD_KEY_BYTES, {
    N: parsed.n,
    r: parsed.r,
    p: parsed.p,
    maxmem: HASH_MAX_MEM,
  });
  return actual.length === parsed.digest.length && timingSafeEqual(parsed.digest, actual);
}

/** One rule the register route and the account service both read. */
export function isAcceptablePassword(password: unknown): password is string {
  return (
    typeof password === "string" &&
    password.length >= PASSWORD_MIN_LENGTH &&
    password.length <= PASSWORD_MAX_LENGTH
  );
}
