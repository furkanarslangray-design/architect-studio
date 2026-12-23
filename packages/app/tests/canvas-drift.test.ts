import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createServer } from "../src/server";

/**
 * `POST /api/projects/{id}/drift` compares the canvas with a real repository
 * scan and returns the drift report plus the merged state. It must never write:
 * the canvas page sends the merged state through the approved PUT afterwards.
 */

let server: Server;
let baseUrl: string;
let repo: string;

const canvasState = {
  version: 1,
  nodes: [{ id: "hand-ui", kind: "ui", name: "Storefront", props: { x: 40, y: 40 } }],
  edges: [],
  decisions: [],
  entities: [],
};

function post(path: string, body: unknown) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeAll(async () => {
  repo = mkdtempSync(join(tmpdir(), "drift-repo-"));
  writeFileSync(
    join(repo, "package.json"),
    JSON.stringify({ name: "drift-service", dependencies: { express: "^4.0.0", pg: "^8.0.0" } }),
  );
  mkdirSync(join(repo, "prisma"), { recursive: true });
  writeFileSync(join(repo, "prisma/schema.prisma"), "model Invoice {\n  id String @id\n}\n");

  server = createServer({ rateLimitPerMinute: 0 });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

describe("project drift endpoint", () => {
  it("reports only-canvas, only-code and changed and merges without writing", async () => {
    const created = (await (await post("/api/projects", { name: "drift project" })).json()) as {
      project: { id: string };
    };
    const projectId = created.project.id;

    const response = await post(`/api/projects/${projectId}/drift`, { path: repo, state: canvasState });
    expect(response.status).toBe(200);
    const payload = (await response.json()) as any;

    // The code side is the scan's own state, not a fixed list.
    expect(payload.code.nodes).toBeGreaterThan(0);
    expect(payload.drift.counts.onlyCode).toBeGreaterThan(0);
    expect(payload.drift.onlyCode.map((entry: { label: string }) => entry.label).join(" ")).toContain("drift-service");
    expect(payload.drift.onlyCanvas.map((entry: { label: string }) => entry.label)).toContain("Storefront");

    // The hand-drawn node survives the merge, and the merged state is valid input.
    const mergedNames = payload.merged.state.nodes.map((node: { name: string }) => node.name);
    expect(mergedNames).toContain("Storefront");
    expect(payload.merged.addedNodes.length).toBeGreaterThan(0);
    expect(payload.merged.keptCanvasOnly).toEqual(["hand-ui"]);

    // Nothing was saved: a proposal is not a revision.
    const after = (await (await fetch(`${baseUrl}/api/projects/${projectId}`)).json()) as { revisions: unknown[] };
    expect(after.revisions).toEqual([]);
  });

  it("uses the last saved revision when the page sends no state", async () => {
    const created = (await (await post("/api/projects", { name: "saved canvas" })).json()) as {
      project: { id: string };
    };
    const projectId = created.project.id;
    const saved = await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: canvasState, version: null, message: "drawn" }),
    });
    expect(saved.status).toBe(201);

    const response = await post(`/api/projects/${projectId}/drift`, { path: repo });
    expect(response.status).toBe(200);
    const payload = (await response.json()) as any;
    expect(payload.drift.onlyCanvas.length).toBeGreaterThan(0);
    expect(payload.merged.keptCanvasOnly).toEqual(["hand-ui"]);
  });

  it("rejects a path that is not a directory", async () => {
    const created = (await (await post("/api/projects", { name: "bad path" })).json()) as {
      project: { id: string };
    };
    const response = await post(`/api/projects/${created.project.id}/drift`, {
      path: join(repo, "missing"),
      state: canvasState,
    });
    expect(response.status).toBe(400);
    expect(((await response.json()) as any).code).toBe("invalid_path");
  });
});
