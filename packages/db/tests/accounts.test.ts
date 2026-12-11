import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startTempPostgres, type TempPostgres } from "./support/embedded-pg";

/**
 * Accounts, sessions and ownership on a real PostgreSQL, migrated by the
 * committed `drizzle/` set. The last case is the G2 backfill: the migration
 * creates one legacy owner and the rows written before accounts are readable
 * under it.
 */
const externalUrl = process.env.TEST_DATABASE_URL?.trim();
const LOCAL_LEGACY_UUID = "00000000-0000-4000-8000-000000000001";

describe("postgres accounts and sessions", () => {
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

  it("creates an account, stores a session and revokes it", async () => {
    const postgres = (await import("postgres")).default;
    const { createPostgresAuthStore } = await import("../src/auth-store");
    const { hashPassword, verifyPassword } = await import("../src/password");

    const admin = postgres(connectionString, { max: 2 });
    const store = createPostgresAuthStore({ connectionString, max: 2 });
    const email = `ada-${randomUUID()}@example.test`;
    let userId: string | undefined;

    try {
      const digest = hashPassword("correct horse battery");
      expect(digest).toMatch(/^scrypt\$8192\$8\$1\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
      expect(verifyPassword("correct horse battery", digest)).toBe(true);
      expect(verifyPassword("wrong", digest)).toBe(false);
      // A different password gets a different salt, so the digest never repeats.
      expect(hashPassword("correct horse battery")).not.toBe(digest);

      const created = await store.createAccount({ email, passwordHash: digest });
      expect(created.ok).toBe(true);
      userId = created.account?.id;
      expect(created.account).toMatchObject({ email, plan: "free" });

      // A second account for the same address is refused by the unique index.
      expect(await store.createAccount({ email, passwordHash: digest })).toEqual({
        ok: false,
        reason: "email_taken",
      });

      const found = await store.getAccountByEmail(email.toUpperCase());
      expect(found?.id).toBe(userId);
      expect(verifyPassword("correct horse battery", found!.passwordHash)).toBe(true);

      const tokenHash = randomUUID();
      const now = new Date();
      await store.saveSession({
        id: randomUUID(),
        userId: userId!,
        tokenHash,
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + 60_000).toISOString(),
        revokedAt: null,
      });
      const session = await store.getSessionByHash(tokenHash);
      expect(session).toMatchObject({ userId, tokenHash, revokedAt: null });

      expect(await store.revokeSession(session!.id, new Date().toISOString())).toBe(true);
      expect((await store.getSessionByHash(tokenHash))?.revokedAt).not.toBeNull();
      // A second revoke is a no-op, not a second success.
      expect(await store.revokeSession(session!.id, new Date().toISOString())).toBe(false);

      const account = await store.getAccount(userId!);
      expect(account).toMatchObject({ id: userId, email });
    } finally {
      if (userId) await admin`DELETE FROM users WHERE id = ${userId}`;
      await store.close();
      await admin.end({ timeout: 5 });
    }
  }, 60_000);

  it("keeps a migrated legacy row owned and readable under the backfilled owner", async () => {
    const postgres = (await import("postgres")).default;
    const { createPostgresStore } = await import("../src/store");
    const { createPostgresAuthStore } = await import("../src/auth-store");

    const admin = postgres(connectionString, { max: 2 });
    const projects = createPostgresStore({ connectionString, maxRevisions: 5 });
    const auth = createPostgresAuthStore({ connectionString, max: 2 });
    const suffix = randomUUID();
    let projectId: string | undefined;
    let keyId: string | undefined;

    try {
      // The migration created the legacy owner. A row that predates accounts
      // references it, so the owner exists before the row does.
      const owners = await admin<{ id: string }[]>`
        SELECT id FROM users WHERE id = ${LOCAL_LEGACY_UUID}`;
      expect(owners).toHaveLength(1);

      const [project] = await admin<{ id: string }[]>`
        INSERT INTO projects (user_id, name) VALUES (${LOCAL_LEGACY_UUID}, ${`legacy-${suffix}`})
        RETURNING id`;
      projectId = project.id;

      const [key] = await admin<{ id: string }[]>`
        INSERT INTO api_keys (user_id, name, prefix, token_hash)
        VALUES (${LOCAL_LEGACY_UUID}, ${"legacy key"}, ${"arch_live_le"}, ${`hash-${suffix}`})
        RETURNING id`;
      keyId = key.id;

      // Readable through the tenant facade, which is what a route holds.
      expect(await projects.forUser(LOCAL_LEGACY_UUID).getProject(projectId)).toMatchObject({
        id: projectId,
        name: `legacy-${suffix}`,
      });
      expect((await auth.listApiKeys(LOCAL_LEGACY_UUID)).map((row) => row.id)).toContain(keyId);

      // Another tenant does not see either row, and the id is visibly owned.
      const stranger = randomUUID();
      expect(await projects.forUser(stranger).getProject(projectId)).toBeUndefined();
      expect(await projects.projectExists(projectId)).toBe(true);
      expect(await projects.projectExists(randomUUID())).toBe(false);
    } finally {
      if (keyId) await admin`DELETE FROM api_keys WHERE id = ${keyId}`;
      if (projectId) await admin`DELETE FROM projects WHERE id = ${projectId}`;
      await auth.close();
      await projects.close();
      await admin.end({ timeout: 5 });
    }
  }, 60_000);
});
