/**
 * Personal API keys for the hosted deployment.
 *
 * The crypto (format, hashing, constant-time compare, throttled `last_used_at`)
 * lives in `@architect-studio/db`; this module only owns the registry that maps
 * a presented token to a user. Plaintext tokens leave `issue()` exactly once.
 */

import {
  API_KEY_PREFIX_LENGTH,
  createLastUsedTracker,
  hashApiKey,
  isApiKeyFormat,
  issueApiKey,
  verifyApiKey,
} from "@architect-studio/db";

import type { Plan } from "./auth";

export interface ApiKeyRecord {
  id: string;
  userId: string;
  name: string;
  prefix: string;
  tokenHash: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export interface VerifiedApiKey {
  userId: string;
  keyId: string;
  plan: Plan;
}

export interface IssuedApiKeyResponse {
  /** The only copy of the secret; never stored, never logged. */
  token: string;
  key: ApiKeyRecord;
}

export interface ApiKeyRegistry {
  issue(userId: string, name?: string): IssuedApiKeyResponse;
  list(userId: string): ApiKeyRecord[];
  revoke(userId: string, keyId: string): boolean;
  verify(token: string): VerifiedApiKey | undefined;
  readonly size: number;
}

export interface ApiKeyRegistryOptions {
  now?: () => Date;
  /** Keys one account may hold at once (default 20). */
  maxPerUser?: number;
  planFor?: (userId: string) => Plan;
}

const DEFAULT_MAX_PER_USER = 20;

export function createApiKeyRegistry(options: ApiKeyRegistryOptions = {}): ApiKeyRegistry {
  const now = options.now ?? (() => new Date());
  const maxPerUser = Math.max(1, options.maxPerUser ?? DEFAULT_MAX_PER_USER);
  const planFor = options.planFor ?? (() => "free" as Plan);
  const keys = new Map<string, ApiKeyRecord>();
  // Same clock as the records, so an injected time in tests also drives the TTL.
  const lastUsed = createLastUsedTracker({ now: () => now().getTime() });

  const activeFor = (userId: string) =>
    [...keys.values()].filter((record) => record.userId === userId && !record.revokedAt);

  return {
    issue(userId, name) {
      if (!userId.trim()) throw new Error("issue needs a user id.");
      if (activeFor(userId).length >= maxPerUser) {
        throw new Error(`This account already holds ${maxPerUser} active keys; revoke one first.`);
      }
      const issued = issueApiKey();
      const record: ApiKeyRecord = {
        id: crypto.randomUUID(),
        userId,
        name: (name ?? "").trim().slice(0, 80),
        prefix: issued.prefix,
        tokenHash: issued.tokenHash,
        createdAt: now().toISOString(),
        lastUsedAt: null,
        revokedAt: null,
      };
      keys.set(record.id, record);
      return { token: issued.token, key: { ...record } };
    },

    list(userId) {
      return [...keys.values()]
        .filter((record) => record.userId === userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((record) => ({ ...record }));
    },

    revoke(userId, keyId) {
      const record = keys.get(keyId);
      // A key that belongs to someone else is reported as missing, not forbidden:
      // the caller must not learn that the id exists.
      if (!record || record.userId !== userId) return false;
      if (!record.revokedAt) record.revokedAt = now().toISOString();
      return true;
    },

    verify(token) {
      if (!isApiKeyFormat(token)) return undefined;
      const tokenHash = hashApiKey(token);
      const record = [...keys.values()].find((entry) => entry.tokenHash === tokenHash);
      if (!record || record.revokedAt) return undefined;
      if (!verifyApiKey(token, record.tokenHash)) return undefined;
      if (lastUsed.shouldWrite(record.id)) record.lastUsedAt = now().toISOString();
      return { userId: record.userId, keyId: record.id, plan: planFor(record.userId) };
    },

    get size() {
      return keys.size;
    },
  };
}

export { API_KEY_PREFIX_LENGTH };
