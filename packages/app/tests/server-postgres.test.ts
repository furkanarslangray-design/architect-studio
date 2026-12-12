import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseState } from "@architect-studio/core";

import { startTempPostgres, type TempPostgres } from "../../db/tests/support/embedded-pg";
import { createServer } from "../src/server";

/**
 * `DATABASE_URL` moves project history out of the local sqlite file. The proof
 * is a real database: create history through one server, close it (the process
 * and its pool go away), and read the same history through a fresh server.
 */
const externalUrl = process.env.TEST_DATABASE_URL?.trim();

const state = parseState({
  version: 1,
  nodes: [
    { id: "svc-1", kind: "service", name: "Hosted API" },
    { id: "db-1", kind: "database", name: "Primary DB" },
  ],
  edges: [{ id: "e1", from: "svc-1", to: "db-1", protocol: "sql" }],
});

describe("server with DATABASE_URL", () => {
  let temp: TempPostgres | undefined;
  let databaseUrl = "";

  beforeAll(async () => {
    if (externalUrl) {
      databaseUrl = externalUrl;
      return;
    }
    temp = await startTempPostgres();
    databaseUrl = temp.url;
  }, 180_000);

  afterAll(async () => {
    await temp?.stop();
  });

  async function startServer(): Promise<{ server: Server; baseUrl: string }> {
    // The owner URL stands in for `APP_DATABASE_URL` here: this suite proves
    // durability, and the role boundary has its own test in packages/db.
    const server = createServer({ databaseUrl, appDatabaseUrl: databaseUrl, rateLimitPerMinute: 0 });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    return { server, baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
  }

  async function stopServer(server: Server): Promise<void> {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }

  it("refuses to start with the owner connection and no app role", () => {
    expect(() => createServer({ databaseUrl, rateLimitPerMinute: 0 })).toThrow(/APP_DATABASE_URL/);
  });

  it("stores project history in postgres and keeps it across a restart", async () => {
    const first = await startServer();
    let projectId = "";
    try {
      const list = (await (await fetch(`${first.baseUrl}/api/projects`)).json()) as { mode: string };
      expect(list.mode).toBe("postgres");

      const created = await fetch(`${first.baseUrl}/api/projects`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Hosted" }),
      });
      expect(created.status).toBe(201);
      const project = (await created.json()) as { project: { id: string; name: string } };
      expect(project.project.name).toBe("Hosted");
      projectId = project.project.id;

      const revision = await fetch(`${first.baseUrl}/api/projects/${projectId}/revisions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ state, message: "first" }),
      });
      expect(revision.status).toBe(201);

      const generated = await fetch(`${first.baseUrl}/api/generate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idea: "postgres orders api", demo: true, projectId }),
      });
      expect(generated.status).toBe(200);
      await generated.arrayBuffer();
    } finally {
      await stopServer(first.server);
    }

    // A second server is a restart: new pool, new store, same database.
    const second = await startServer();
    try {
      const list = (await (await fetch(`${second.baseUrl}/api/projects`)).json()) as {
        mode: string;
        projects: { id: string; name: string; revisionCount: number }[];
      };
      expect(list.mode).toBe("postgres");
      const project = list.projects.find((item) => item.id === projectId);
      expect(project).toMatchObject({ name: "Hosted", revisionCount: 1 });

      const detail = (await (await fetch(`${second.baseUrl}/api/projects/${projectId}`)).json()) as {
        revisions: { message: string }[];
        packages: number;
      };
      expect(detail.revisions.map((item) => item.message)).toEqual(["first"]);
      expect(detail.packages).toBe(1);
    } finally {
      await stopServer(second.server);
    }
  }, 120_000);
});
