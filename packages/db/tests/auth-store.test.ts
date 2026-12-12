import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startTempPostgres, type TempPostgres } from "./support/embedded-pg";

/**
 * The auth tables are the reason a deploy no longer signs every MCP client out:
 * clients, tokens, keys and the GitHub -> user mapping must be readable by a
 * fresh store instance. Each test writes through one store and reads through
 * another, which is exactly what a process restart does.
 */
const externalUrl = process.env.TEST_DATABASE_URL?.trim();
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO = "2026-01-01T00:00:00.000Z";

describe("postgres auth store", () => {
  let temp: TempPostgres | undefined;
  let connectionString = "";

  beforeAll(async () => {
    if (externalUrl) {
      connectionString = externalUrl;
      return;
    }
    temp = await startTempPostgres();
    connectionString = temp.url;
  }, 180_000);

  afterAll(async () => {
    await temp?.stop();
  });

  it("keeps clients, tokens, keys and the GitHub mapping across a restart", async () => {
    const { createPostgresAuthStore } = await import("../src/auth-store");
    const first = createPostgresAuthStore({ connectionString, max: 2 });

    const githubId = `gh-${randomUUID()}`;
    const clientId = `arch_client_${randomUUID()}`;
    const tokenHash = randomUUID().replace(/-/g, "");
    const keyId = randomUUID();
    const keyHash = randomUUID().replace(/-/g, "");
    let userId = "";

    try {
      await first.ready();
      userId = await first.resolveGithubUser({ githubId, githubLogin: "octocat" });
      expect(userId).toMatch(UUID_PATTERN);

      await first.saveOAuthClient({
        clientId,
        clientName: "MCP client",
        redirectUris: ["http://127.0.0.1:4000/cb"],
        ip: "127.0.0.1",
        createdAt: ISO,
      });
      await first.saveOAuthToken({
        tokenHash,
        clientId,
        userId,
        scopes: ["architect:read"],
        expiresAt: "2027-01-01T00:00:00.000Z",
        revokedAt: null,
      });
      await first.saveApiKey({
        id: keyId,
        userId,
        name: "laptop",
        prefix: "arch_live_ab",
        tokenHash: keyHash,
        createdAt: ISO,
        lastUsedAt: null,
        revokedAt: null,
      });
    } finally {
      await first.close();
    }

    const second = createPostgresAuthStore({ connectionString, max: 2 });
    try {
      expect(await second.getOAuthClient(clientId)).toMatchObject({
        clientId,
        clientName: "MCP client",
        redirectUris: ["http://127.0.0.1:4000/cb"],
        ip: "127.0.0.1",
      });
      expect(await second.getOAuthToken(tokenHash)).toMatchObject({
        userId,
        clientId,
        scopes: ["architect:read"],
        revokedAt: null,
      });
      expect(await second.getApiKeyByHash(keyHash)).toMatchObject({ id: keyId, userId, name: "laptop" });
      expect((await second.listApiKeys(userId)).map((key) => key.id)).toEqual([keyId]);
      expect(await second.countActiveApiKeys(userId)).toBe(1);
      // Signing in again with the same GitHub account lands in the same tenant.
      expect(await second.resolveGithubUser({ githubId })).toBe(userId);
    } finally {
      await second.close();
    }
  });

  it("revokes and touches keys without crossing tenants", async () => {
    const { createPostgresAuthStore } = await import("../src/auth-store");
    const store = createPostgresAuthStore({ connectionString, max: 2 });
    const suffix = randomUUID();
    try {
      const alice = await store.resolveGithubUser({ githubId: `gh-a-${suffix}` });
      const bob = await store.resolveGithubUser({ githubId: `gh-b-${suffix}` });
      expect(alice).not.toBe(bob);

      const keyId = randomUUID();
      const tokenHash = randomUUID().replace(/-/g, "");
      await store.saveApiKey({
        id: keyId,
        userId: alice,
        name: "alice laptop",
        prefix: "arch_live_cd",
        tokenHash,
        createdAt: ISO,
        lastUsedAt: null,
        revokedAt: null,
      });

      expect(await store.getApiKey(bob, keyId)).toBeUndefined();
      expect(await store.revokeApiKey(bob, keyId, ISO)).toBe(false);
      expect(await store.countActiveApiKeys(bob)).toBe(0);

      const touchedAt = "2026-01-02T00:00:00.000Z";
      await store.touchApiKey(keyId, touchedAt, tokenHash);
      expect((await store.getApiKey(alice, keyId))?.lastUsedAt).toBe(touchedAt);

      expect(await store.revokeApiKey(alice, keyId, ISO)).toBe(true);
      expect(await store.getApiKeyByHash(tokenHash)).toMatchObject({ revokedAt: ISO });
      expect(await store.countActiveApiKeys(alice)).toBe(0);
      expect(await store.revokeApiKey(alice, keyId, ISO)).toBe(false);
    } finally {
      await store.close();
    }
  });

  it("revokes tokens once and prunes only expired rows", async () => {
    const { createPostgresAuthStore } = await import("../src/auth-store");
    const store = createPostgresAuthStore({ connectionString, max: 2 });
    const suffix = randomUUID();
    try {
      const userId = await store.resolveGithubUser({ githubId: `gh-token-${suffix}` });
      const activeHash = randomUUID().replace(/-/g, "");
      const expiredHash = randomUUID().replace(/-/g, "");
      const base = {
        clientId: `arch_client_${suffix}`,
        userId,
        scopes: ["architect:read"],
        revokedAt: null,
      };
      await store.saveOAuthToken({ ...base, tokenHash: activeHash, expiresAt: "2027-01-01T00:00:00.000Z" });
      await store.saveOAuthToken({ ...base, tokenHash: expiredHash, expiresAt: "2020-01-01T00:00:00.000Z" });

      expect(await store.revokeOAuthToken(activeHash, ISO)).toBe(true);
      expect(await store.revokeOAuthToken(activeHash, ISO)).toBe(false);
      expect((await store.getOAuthToken(activeHash))?.revokedAt).toBe(ISO);

      expect(await store.pruneOAuthTokens(new Date().toISOString())).toBeGreaterThanOrEqual(1);
      expect(await store.getOAuthToken(expiredHash)).toBeUndefined();
    } finally {
      await store.close();
    }
  });

  it("refuses a non-UUID subject instead of writing a broken foreign key", async () => {
    const { createPostgresAuthStore } = await import("../src/auth-store");
    const store = createPostgresAuthStore({ connectionString, max: 1 });
    try {
      await expect(store.ensureUser("local-user")).rejects.toThrowError(/UUID user id/);
    } finally {
      await store.close();
    }
  });

  it("reports an unreachable database through ready()", async () => {
    const { createPostgresAuthStore } = await import("../src/auth-store");
    const store = createPostgresAuthStore({
      connectionString: "postgres://nobody:nobody@127.0.0.1:1/missing",
      connectTimeoutSeconds: 2,
    });
    try {
      await expect(store.ready()).rejects.toThrow(/Cannot reach the Postgres database/);
    } finally {
      await store.close().catch(() => undefined);
    }
  });
});
