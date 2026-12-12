import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startTempPostgres, type TempPostgres } from "./support/embedded-pg";

/**
 * S2, proven against the real role: `architect_app` is a plain login role, and
 * the policies in `drizzle/0006_tenant_isolation.sql` hide rows it may not see.
 *
 * The owner connection creates fixtures and the role itself, exactly as a
 * deployment does: migrations and role setup run as the owner, the app does not.
 */
const externalUrl = process.env.TEST_DATABASE_URL?.trim();

function appUrlOf(ownerUrl: string): string {
  const url = new URL(ownerUrl);
  url.username = "architect_app";
  url.password = "architect";
  return url.toString();
}

describe("tenant isolation with row level security", () => {
  let temp: TempPostgres | undefined;
  let ownerUrl = "";
  let appUrl = "";

  beforeAll(async () => {
    if (externalUrl) {
      ownerUrl = externalUrl;
    } else {
      temp = await startTempPostgres();
      ownerUrl = temp.url;
    }
    appUrl = appUrlOf(ownerUrl);

    const postgres = (await import("postgres")).default;
    const roleSql = await readFile(join(__dirname, "..", "scripts", "app-role.sql"), "utf8");
    const owner = postgres(ownerUrl, { max: 1 });
    try {
      await owner.unsafe(roleSql);
    } finally {
      await owner.end({ timeout: 5 });
    }
  }, 180_000);

  afterAll(async () => {
    await temp?.stop();
  });

  it("returns no row when no tenant setting is present, even though rows exist", async () => {
    const postgres = (await import("postgres")).default;
    const owner = postgres(ownerUrl, { max: 1 });
    const app = postgres(appUrl, { max: 1 });
    const suffix = randomUUID();
    try {
      const [alice] = await owner<{ id: string }[]>`
        INSERT INTO users (github_login) VALUES (${`rls-${suffix}-a`}) RETURNING id`;
      await owner`INSERT INTO projects (user_id, name) VALUES (${alice.id}, 'alice project')`;

      // The owner sees the row (FORCE RLS applies to owners, but the migration
      // role is a superuser); the app role sees nothing without a setting.
      const ownerCount = await owner<{ count: number }[]>`SELECT count(*)::int AS count FROM projects`;
      expect(ownerCount[0]?.count).toBeGreaterThan(0);
      const appCount = await app<{ count: number }[]>`SELECT count(*)::int AS count FROM projects`;
      expect(appCount[0]?.count).toBe(0);

      await owner`DELETE FROM users WHERE id = ${alice.id}`;
    } finally {
      await app.end({ timeout: 5 });
      await owner.end({ timeout: 5 });
    }
  });

  it("scopes a query with no WHERE clause to the tenant in the transaction", async () => {
    const postgres = (await import("postgres")).default;
    const { createPostgresStore } = await import("../src/store");
    const { createTenantDatabase } = await import("../src/tenant");
    const owner = postgres(ownerUrl, { max: 1 });
    const suffix = randomUUID();
    const userIds: string[] = [];
    try {
      const [alice] = await owner<{ id: string }[]>`
        INSERT INTO users (github_login) VALUES (${`rls-${suffix}-a`}) RETURNING id`;
      const [bob] = await owner<{ id: string }[]>`
        INSERT INTO users (github_login) VALUES (${`rls-${suffix}-b`}) RETURNING id`;
      userIds.push(alice.id, bob.id);
      const [aliceProject] = await owner<{ id: string }[]>`
        INSERT INTO projects (user_id, name) VALUES (${alice.id}, 'shared') RETURNING id`;
      const [bobProject] = await owner<{ id: string }[]>`
        INSERT INTO projects (user_id, name) VALUES (${bob.id}, 'shared') RETURNING id`;

      const store = createPostgresStore({ connectionString: appUrl, max: 2 });
      try {
        // Even a query with no WHERE keeps its own rows and only its own rows.
        const tenants = createTenantDatabase({ connectionString: appUrl, max: 2 });
        try {
          const { projects } = await import("../src/schema");
          const visible = await tenants.withTenant(alice.id, (tx) =>
            tx.select({ id: projects.id }).from(projects),
          );
          expect(visible.map((row) => row.id)).toEqual([aliceProject.id]);
        } finally {
          await tenants.close();
        }

        const aliceStore = store.forUser(alice.id);
        expect((await aliceStore.listProjects()).map((project) => project.id)).toEqual([aliceProject.id]);
        expect(await aliceStore.getProject(bobProject.id)).toBeUndefined();
        // The 403-vs-404 helper still answers without exposing the row.
        expect(await store.projectExists(bobProject.id)).toBe(true);
        expect(await store.projectExists(randomUUID())).toBe(false);
        expect((await aliceStore.createProject("created by the app role")).name).toBe(
          "created by the app role",
        );
      } finally {
        await store.close();
      }
    } finally {
      await owner`DELETE FROM users WHERE id = ANY(${userIds})`;
      await owner.end({ timeout: 5 });
    }
  });

  it("gives the app role no superuser bit and no way to SET ROLE", async () => {
    const postgres = (await import("postgres")).default;
    const app = postgres(appUrl, { max: 1 });
    try {
      const [role] = await app<{ rolsuper: boolean; rolbypassrls: boolean }[]>`
        SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`;
      expect(role).toEqual({ rolsuper: false, rolbypassrls: false });

      // The owner role is a superuser (or the migration role in production).
      const ownerRole = decodeURIComponent(new URL(ownerUrl).username);
      await expect(app.unsafe(`SET ROLE "${ownerRole}"`)).rejects.toThrow(
        /permission denied|must be member/i,
      );
      await expect(app`ALTER ROLE architect_app BYPASSRLS`).rejects.toThrow(/permission denied/i);
    } finally {
      await app.end({ timeout: 5 });
    }
  });

  it("keeps the tables owned by the migration role", async () => {
    const postgres = (await import("postgres")).default;
    const owner = postgres(ownerUrl, { max: 1 });
    try {
      const rows = await owner<{ tableowner: string }[]>`
        SELECT tableowner FROM pg_tables
         WHERE schemaname = 'public'
           AND tablename IN ('projects', 'api_keys', 'usage_events', 'sessions', 'processed_webhooks')`;
      expect(rows).toHaveLength(5);
      for (const row of rows) expect(row.tableowner).not.toBe("architect_app");
    } finally {
      await owner.end({ timeout: 5 });
    }
  });

  it("serves sessions, keys and usage through the app role", async () => {
    const postgres = (await import("postgres")).default;
    const { createPostgresAuthStore } = await import("../src/auth-store");
    const { createPostgresBillingStore } = await import("../src/billing-store");
    const owner = postgres(ownerUrl, { max: 1 });
    const suffix = randomUUID();
    const userIds: string[] = [];
    try {
      const [alice] = await owner<{ id: string }[]>`
        INSERT INTO users (github_login) VALUES (${`rls-${suffix}-a`}) RETURNING id`;
      userIds.push(alice.id);

      const auth = createPostgresAuthStore({ connectionString: appUrl, max: 2 });
      const billing = createPostgresBillingStore({ connectionString: appUrl, max: 2 });
      try {
        const now = new Date();
        await auth.saveSession({
          id: randomUUID(),
          userId: alice.id,
          tokenHash: `hash-${suffix}`,
          createdAt: now.toISOString(),
          expiresAt: new Date(now.getTime() + 60_000).toISOString(),
          revokedAt: null,
        });
        expect(await auth.getSessionByHash(`hash-${suffix}`)).toMatchObject({ userId: alice.id });
        expect((await auth.pruneSessions(new Date(now.getTime() + 120_000).toISOString()))).toBe(0);

        const keyId = randomUUID();
        await auth.saveApiKey({
          id: keyId,
          userId: alice.id,
          name: "laptop",
          prefix: "arch_live_ab",
          tokenHash: `key-${suffix}`,
          createdAt: now.toISOString(),
          lastUsedAt: null,
          revokedAt: null,
        });
        expect(await auth.getApiKeyByHash(`key-${suffix}`)).toMatchObject({ id: keyId });
        await auth.touchApiKey(keyId, new Date().toISOString(), `key-${suffix}`);
        expect((await auth.listApiKeys(alice.id)).map((key) => key.id)).toEqual([keyId]);
        expect(await auth.revokeApiKey(alice.id, keyId, new Date().toISOString())).toBe(true);

        await billing.recordUsage({ userId: alice.id, tool: "generate" });
        expect(await billing.countUsage(alice.id, "generate", new Date(now.getTime() - 60_000))).toBe(1);

        // The shared webhook ledger stays usable without a tenant setting …
        expect(await billing.recordEvent({ id: `event-${suffix}`, type: "order.paid" })).toBe(true);
        expect(await billing.recordEvent({ id: `event-${suffix}`, type: "order.paid" })).toBe(false);
        // … and a plan change is written with its tenant.
        const applied = await billing.applyWebhook({
          eventId: `applied-${suffix}`,
          kind: "order.paid",
          outcome: "applied",
          nextPlan: {
            userId: alice.id,
            plan: "pro",
            planPeriodEnd: null,
            cancelAtPeriodEnd: false,
          },
        });
        expect(applied).toEqual({ fresh: true, applied: true });
        expect((await billing.getPlan(alice.id))?.plan).toBe("pro");
      } finally {
        await auth.close();
        await billing.close();
      }
    } finally {
      await owner`DELETE FROM users WHERE id = ANY(${userIds})`;
      await owner.end({ timeout: 5 });
    }
  });
});
