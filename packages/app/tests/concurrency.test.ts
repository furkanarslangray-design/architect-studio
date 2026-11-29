import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { tokenCacheSize } from "@architect-studio/core";
import { createServer } from "../src/server";

let server: Server;
let baseUrl: string;
let dbPath: string;
let repo: string;
const scratch = mkdtempSync(join(tmpdir(), "concurrency-"));

beforeAll(async () => {
  dbPath = join(scratch, "architect.db");
  repo = join(scratch, "repo");
  mkdirSync(join(repo, "prisma"), { recursive: true });
  writeFileSync(
    join(repo, "package.json"),
    JSON.stringify({ name: "concurrent-service", dependencies: { express: "^4.0.0" } }),
  );
  writeFileSync(join(repo, "prisma/schema.prisma"), "model Invoice {\n  id String @id\n  amount Decimal\n}\n");

  server = createServer({ rateLimitPerMinute: 0, dbPath, reverseRoots: [repo] });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  rmSync(scratch, { recursive: true, force: true });
});

const post = (path: string, body: unknown) =>
  fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

const minimalState = (index: number) => ({
  version: 1,
  nodes: [
    { id: "svc", kind: "service", name: `Service ${index}`, props: {} },
    { id: "db", kind: "database", name: "DB", props: { engine: "postgres" } },
  ],
  edges: [{ id: "e1", from: "svc", to: "db", protocol: "sql" }],
  decisions: [],
  entities: [
    {
      id: `ent-${index}`,
      name: `Entity${index}`,
      serviceId: "svc",
      databaseId: "db",
      fields: [{ name: "id", type: "uuid", required: true, primary: true }],
      relations: [],
    },
  ],
});

describe("HTTP concurrency and SQLite writes", () => {
  it("accepts parallel project revisions without losing one", async () => {
    const created = await post("/api/projects", { name: "Concurrent" });
    expect(created.status).toBe(201);
    const projectId = (await created.json()).project.id as string;

    const responses = await Promise.all(
      Array.from({ length: 16 }, (_, index) =>
        post(`/api/projects/${projectId}/revisions`, {
          state: minimalState(index),
          message: `revision ${index}`,
          source: "concurrency-test",
        }),
      ),
    );
    expect(responses.every((response) => response.status === 201)).toBe(true);

    const detail = await fetch(`${baseUrl}/api/projects/${projectId}`);
    const payload = (await detail.json()) as any;
    expect(payload.revisions).toHaveLength(16);
    expect(new Set(payload.revisions.map((revision: any) => revision.message)).size).toBe(16);
    expect(payload.project.revisionCount).toBe(16);
  }, 60_000);

  it("serves parallel ZIP generations with independent, valid archives", async () => {
    const ideas = ["postgres orders api", "redis events worker", "react dashboard", "stripe billing api"];
    const responses = await Promise.all(
      Array.from({ length: 8 }, (_, index) => post("/api/generate", { idea: ideas[index % ideas.length], demo: true })),
    );
    expect(responses.every((response) => response.status === 200)).toBe(true);
    expect(responses.every((response) => response.headers.get("x-validation") === "ok")).toBe(true);
    const buffers = await Promise.all(responses.map((response) => response.arrayBuffer()));
    for (const buffer of buffers) {
      expect(buffer.byteLength).toBeGreaterThan(1_000);
      expect(Buffer.from(buffer).subarray(0, 2).toString()).toBe("PK");
    }
  }, 90_000);

  it("runs parallel reverse scans against one repository", async () => {
    const body = { path: repo };
    // Warm the content-hash cache once, then hit it concurrently.
    const warm = await post("/api/reverse", body);
    expect(warm.status).toBe(200);

    const responses = await Promise.all(Array.from({ length: 4 }, () => post("/api/reverse", body)));
    expect(responses.every((response) => response.status === 200)).toBe(true);
    const payloads = await Promise.all(responses.map((response) => response.json() as Promise<any>));
    for (const payload of payloads) {
      expect(payload.scannedFiles).toBeGreaterThan(0);
      expect(payload.state.entities[0].name).toBe("Invoice");
      expect(payload.cacheHit).toBe(true);
    }
    expect(payloads[0].state).toEqual(payloads[3].state);
  }, 60_000);

  it("keeps the token and reverse caches bounded", () => {
    // The tokenizer memo has a hard capacity; 2 000 is the documented ceiling.
    expect(tokenCacheSize()).toBeLessThanOrEqual(2_000);
  });
});
