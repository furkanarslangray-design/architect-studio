/**
 * Personal API keys for the hosted deployment.
 *
 * The crypto (format, hashing, constant-time compare, throttled `last_used_at`)
 * lives in `@architect-studio/db`; this module owns the registry that maps a
 * presented token to a user. Records go through an `AuthStore`, so a key issued
 * before a deploy still authenticates after it when `DATABASE_URL` is set.
 * Plaintext tokens leave `issue()` exactly once.
 */

import { randomUUID } from "node:crypto";
import {
  API_KEY_PREFIX_LENGTH,
  createLastUsedTracker,
  hashApiKey,
  isApiKeyFormat,
  issueApiKey,
  verifyApiKey,
  type AuthApiKeyRecord,
  type AuthStore,
} from "@architect-studio/db";

import { createMemoryAuthStore } from "./auth-store";
import type { Plan } from "./auth";

export type ApiKeyRecord = AuthApiKeyRecord;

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
  issue(userId: string, name?: string): Promise<IssuedApiKeyResponse>;
  list(userId: string): Promise<ApiKeyRecord[]>;
  revoke(userId: string, keyId: string): Promise<boolean>;
  verify(token: string): Promise<VerifiedApiKey | undefined>;
}

export interface ApiKeyRegistryOptions {
  now?: () => Date;
  /** Keys one account may hold at once (default 20). */
  maxPerUser?: number;
  planFor?: (userId: string) => Plan;
  /** Durable state; defaults to an in-memory store. */
  store?: AuthStore;
}

const DEFAULT_MAX_PER_USER = 20;

export function createApiKeyRegistry(options: ApiKeyRegistryOptions = {}): ApiKeyRegistry {
  const now = options.now ?? (() => new Date());
  const maxPerUser = Math.max(1, options.maxPerUser ?? DEFAULT_MAX_PER_USER);
  const planFor = options.planFor ?? (() => "free" as Plan);
  const store = options.store ?? createMemoryAuthStore();
  // Same clock as the records, so an injected time in tests also drives the TTL.
  const lastUsed = createLastUsedTracker({ now: () => now().getTime() });

  return {
    async issue(userId, name) {
      const owner = userId?.trim() ?? "";
      if (!owner) throw new Error("issue needs a user id.");
      if ((await store.countActiveApiKeys(owner)) >= maxPerUser) {
        throw new Error(`This account already holds ${maxPerUser} active keys; revoke one first.`);
      }
      const issued = issueApiKey();
      const record: ApiKeyRecord = {
        id: randomUUID(),
        userId: owner,
        name: (name ?? "").trim().slice(0, 80),
        prefix: issued.prefix,
        tokenHash: issued.tokenHash,
        createdAt: now().toISOString(),
        lastUsedAt: null,
        revokedAt: null,
      };
      await store.saveApiKey(record);
      return { token: issued.token, key: { ...record } };
    },

    list(userId) {
      return store.listApiKeys(userId?.trim() ?? "");
    },

    async revoke(userId, keyId) {
      const owner = userId?.trim() ?? "";
      const record = await store.getApiKey(owner, keyId);
      // A key that belongs to someone else is reported as missing, not forbidden:
      // the caller must not learn that the id exists.
      if (!record || record.userId !== owner) return false;
      if (!record.revokedAt) await store.revokeApiKey(owner, keyId, now().toISOString());
      return true;
    },

    async verify(token) {
      if (!isApiKeyFormat(token)) return undefined;
      const tokenHash = hashApiKey(token);
      const record = await store.getApiKeyByHash(tokenHash);
      if (!record || record.revokedAt) return undefined;
      if (!verifyApiKey(token, record.tokenHash)) return undefined;
      if (lastUsed.shouldWrite(record.id)) {
        await store.touchApiKey(record.id, now().toISOString(), tokenHash);
      }
      return { userId: record.userId, keyId: record.id, plan: planFor(record.userId) };
    },
  };
}

export { API_KEY_PREFIX_LENGTH };
