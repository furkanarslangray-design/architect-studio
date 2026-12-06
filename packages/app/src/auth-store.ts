/**
 * The in-memory `AuthStore`, plus the one place that decides which store the
 * server gets.
 *
 * Without `DATABASE_URL` this is the whole implementation: OAuth clients,
 * tokens and api keys live in Maps and behave exactly as before the hosted
 * tables existed. With `DATABASE_URL` the same port is served by
 * `createPostgresAuthStore`, so a restart no longer signs everyone out.
 */

import { randomUUID } from "node:crypto";
import {
  createPostgresAuthStore,
  type AuthApiKeyRecord,
  type AuthClientRecord,
  type AuthStore,
  type AuthTokenRecord,
} from "@architect-studio/db";

import { assertNoEphemeralFallback } from "./config";

function requireSubject(userId: string): string {
  const id = userId?.trim() ?? "";
  if (!id) throw new Error("A user id must not be empty.");
  return id;
}

/**
 * Lenient about subjects on purpose: the local CLI and the tests use ids like
 * `local-user`, and nothing here writes to a `uuid` column.
 */
export function createMemoryAuthStore(): AuthStore {
  const clients = new Map<string, AuthClientRecord>();
  const tokens = new Map<string, AuthTokenRecord>();
  const apiKeys = new Map<string, AuthApiKeyRecord>();
  const userIdsByGithubId = new Map<string, string>();

  return {
    async ensureUser(userId) {
      requireSubject(userId);
    },

    async resolveGithubUser(input) {
      const githubId = input.githubId?.trim();
      if (!githubId) throw new Error("resolveGithubUser needs a GitHub id.");
      const existing = userIdsByGithubId.get(githubId);
      if (existing) return existing;
      const userId = randomUUID();
      userIdsByGithubId.set(githubId, userId);
      return userId;
    },

    async saveOAuthClient(client) {
      clients.set(client.clientId, { ...client, redirectUris: [...client.redirectUris] });
    },

    async getOAuthClient(clientId) {
      const client = clients.get(clientId);
      return client ? { ...client, redirectUris: [...client.redirectUris] } : undefined;
    },

    async saveOAuthToken(token) {
      tokens.set(token.tokenHash, { ...token, scopes: [...token.scopes] });
    },

    async getOAuthToken(tokenHash) {
      const token = tokens.get(tokenHash);
      return token ? { ...token, scopes: [...token.scopes] } : undefined;
    },

    async revokeOAuthToken(tokenHash, at) {
      const token = tokens.get(tokenHash);
      if (!token || token.revokedAt) return false;
      token.revokedAt = at;
      return true;
    },

    async pruneOAuthTokens(now) {
      const at = Date.parse(now);
      let removed = 0;
      for (const [hash, token] of tokens) {
        if (Date.parse(token.expiresAt) <= at) {
          tokens.delete(hash);
          removed += 1;
        }
      }
      return removed;
    },

    async saveApiKey(key) {
      apiKeys.set(key.id, { ...key, userId: requireSubject(key.userId) });
    },

    async listApiKeys(userId) {
      const id = requireSubject(userId);
      return [...apiKeys.values()]
        .filter((key) => key.userId === id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((key) => ({ ...key }));
    },

    async countActiveApiKeys(userId) {
      const id = requireSubject(userId);
      return [...apiKeys.values()].filter((key) => key.userId === id && !key.revokedAt).length;
    },

    async getApiKeyByHash(tokenHash) {
      const key = [...apiKeys.values()].find((entry) => entry.tokenHash === tokenHash);
      return key ? { ...key } : undefined;
    },

    async getApiKey(userId, keyId) {
      const id = requireSubject(userId);
      const key = apiKeys.get(keyId);
      return key && key.userId === id ? { ...key } : undefined;
    },

    async revokeApiKey(userId, keyId, at) {
      const key = apiKeys.get(keyId);
      if (!key || key.userId !== requireSubject(userId) || key.revokedAt) return false;
      key.revokedAt = at;
      return true;
    },

    async touchApiKey(keyId, at) {
      const key = apiKeys.get(keyId);
      if (key) key.lastUsedAt = at;
    },

    async ready() {
      // Nothing to wait for.
    },

    async close() {
      // Nothing to release.
    },
  };
}

export type AuthStoreFromEnv =
  | { kind: "memory"; store: AuthStore }
  | { kind: "postgres"; store: AuthStore };

/**
 * `DATABASE_URL` selects the hosted store. It is only consulted when auth is
 * enabled: with no remote deployment the local user owns everything, api keys
 * cannot authenticate anything, and memory keeps today's behaviour byte for
 * byte.
 */
export function createAuthStoreFromEnv(
  env: NodeJS.ProcessEnv = process.env,
  options: { connectionString?: string } = {},
): AuthStoreFromEnv {
  // The explicit string wins so an embedding (the server's `databaseUrl`) can
  // point at Postgres without touching the environment.
  const connectionString = options.connectionString?.trim() || env.DATABASE_URL?.trim();
  if (connectionString) {
    return { kind: "postgres", store: createPostgresAuthStore({ connectionString }) };
  }
  assertNoEphemeralFallback(env, "auth store", "DATABASE_URL");
  return { kind: "memory", store: createMemoryAuthStore() };
}
