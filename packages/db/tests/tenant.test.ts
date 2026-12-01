import { randomUUID } from "node:crypto";

import { emptyState } from "@architect-studio/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startTempPostgres, type TempPostgres } from "./support/embedded-pg";

/**
 * Integration coverage for the one invariant the type system cannot express:
 * a facade returned by `forUser(a)` must not reach `b`'s rows.
 *
 * `TEST_DATABASE_URL` selects an already-migrated database; without it the
 * suite starts its own PostgreSQL from the bundled binaries (see
 * `support/embedded-pg.ts`), so it runs everywhere — no Docker, no system
 * install, no root.
 */
const externalUrl = process.env.TEST_DATABASE_URL?.trim();

describe("postgres tenant store", () => {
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

  it("isolates two tenants with identical project names", async () => {
    const postgres = (await import("postgres")).default;
    const { createPostgresStore } = await import("../src/store");

    const admin = postgres(connectionString, { max: 2 });
    const suffix = randomUUID();
    const store = createPostgresStore({ connectionString, max: 2 });
    const userIds: string[] = [];

    try {
      await store.ready();
      const [first] = await admin<{ id: string }[]>`
        INSERT INTO users (github_login) VALUES (${`tenant-${suffix}-a`}) RETURNING id`;
      const [second] = await admin<{ id: string }[]>`
        INSERT INTO users (github_login) VALUES (${`tenant-${suffix}-b`}) RETURNING id`;
      userIds.push(first.id, second.id);

      const alice = store.forUser(first.id);
      const bob = store.forUser(second.id);

      const aliceProject = await alice.createProject("shared-name");
      const bobProject = await bob.createProject("shared-name");
      expect(aliceProject.id).not.toBe(bobProject.id);

      expect((await alice.listProjects()).map((project) => project.id)).toEqual([aliceProject.id]);
      expect((await bob.listProjects()).map((project) => project.id)).toEqual([bobProject.id]);

      expect(await alice.getProject(bobProject.id)).toBeUndefined();
      expect(await bob.getProject(aliceProject.id)).toBeUndefined();

      const state = emptyState();
      const revision = await alice.addRevision(aliceProject.id, { state, message: "first" });
      expect(revision?.projectId).toBe(aliceProject.id);
      expect(await bob.listRevisions(aliceProject.id)).toEqual([]);
      expect(await bob.getRevision(aliceProject.id, revision!.id)).toBeUndefined();
      expect(await bob.addRevision(aliceProject.id, { state })).toBeUndefined();

      const roundTrip = await alice.getRevision(aliceProject.id, revision!.id);
      expect(roundTrip?.state).toEqual(state);

      const restored = await alice.restoreRevision(aliceProject.id, revision!.id);
      expect(restored?.source).toBe("restore");
      expect((await alice.listRevisions(aliceProject.id)).map((entry) => entry.id)).toContain(restored!.id);

      const pkg = await alice.addPackage({ projectId: aliceProject.id, sha256: "a".repeat(64), bytes: 12 });
      expect(pkg?.sha256).toHaveLength(64);
      expect(await alice.countPackages(aliceProject.id)).toBe(1);
      expect(await bob.countPackages(aliceProject.id)).toBe(0);
      expect(await bob.addPackage({ projectId: aliceProject.id, sha256: "b".repeat(64), bytes: 1 })).toBeUndefined();
    } finally {
      if (userIds.length > 0) {
        await admin`DELETE FROM users WHERE id = ANY(${userIds})`;
      }
      await store.close();
      await admin.end({ timeout: 5 });
    }
  });

  it("reports an unreachable database through ready()", async () => {
    const { createPostgresStore } = await import("../src/store");
    const store = createPostgresStore({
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
