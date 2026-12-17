import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { parseState } from "@architect-studio/core";

import {
  canvasResponseSchema,
  canvasSaveResponseSchema,
  errorEnvelopeSchema,
  revisionResponseSchema,
  versionConflictSchema,
} from "../src/contract";
import { createMemoryAuthStore } from "../src/auth-store";
import { createServer } from "../src/server";

const stateA = parseState({
  version: 1,
  nodes: [{ id: "svc-1", kind: "service", name: "Storefront API", props: { x: 10, y: 20 } }],
});
const stateB = parseState({
  version: 1,
  nodes: [
    { id: "svc-1", kind: "service", name: "Storefront API", props: { x: 10, y: 20 } },
    { id: "db-1", kind: "database", name: "Primary DB", props: { x: 260, y: 20 } },
  ],
  edges: [{ id: "e1", from: "svc-1", to: "db-1", protocol: "sql" }],
});

interface UserSession {
  id: string;
  cookie: string;
  csrf: string;
}

let server: Server;
let baseUrl = "";

beforeAll(async () => {
  server = createServer({
    rateLimitPerMinute: 0,
    auth: {
      issuerUrl: "https://auth.example.test",
      store: createMemoryAuthStore(),
      sessionSecret: "canvas-test-secret",
    },
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

async function register(email: string): Promise<UserSession> {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "correct horse battery" }),
  });
  expect(response.status).toBe(201);
  const body = (await response.json()) as { user: { id: string }; csrfToken: string };
  const cookie = (response.headers.getSetCookie?.() ?? [])[0]?.split(";")[0] ?? "";
  return { id: body.user.id, cookie, csrf: body.csrfToken };
}

function headersFor(user: UserSession, write = false): Record<string, string> {
  return {
    cookie: user.cookie,
    ...(write ? { "content-type": "application/json", "x-csrf-token": user.csrf } : {}),
  };
}

async function createProject(user: UserSession, name: string): Promise<string> {
  const response = await fetch(`${baseUrl}/api/projects`, {
    method: "POST",
    headers: headersFor(user, true),
    body: JSON.stringify({ name }),
  });
  expect(response.status).toBe(201);
  return ((await response.json()) as { project: { id: string } }).project.id;
}

describe("canvas persistence API", () => {
  it("saves every edit as a restorable revision and reads the current state safely", async () => {
    const user = await register("canvas-owner@example.test");
    const projectId = await createProject(user, "Canvas history");

    const empty = await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, {
      headers: headersFor(user),
    });
    expect(empty.status).toBe(200);
    expect(canvasResponseSchema.parse(await empty.json())).toMatchObject({
      version: null,
      revisionId: null,
      state: null,
      revisions: [],
    });

    const first = await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, {
      method: "PUT",
      headers: headersFor(user, true),
      body: JSON.stringify({ state: stateA, version: null, message: "add api", source: "canvas" }),
    });
    expect(first.status).toBe(201);
    const firstBody = canvasSaveResponseSchema.parse(await first.json());
    expect(firstBody.revision.state).toEqual(stateA);
    expect(firstBody.version).toBe(firstBody.revision.id);

    const second = await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, {
      method: "PUT",
      headers: headersFor(user, true),
      body: JSON.stringify({ state: stateB, version: firstBody.version, message: "add db", source: "canvas" }),
    });
    expect(second.status).toBe(201);
    const secondBody = canvasSaveResponseSchema.parse(await second.json());
    expect(secondBody.revision.state).toEqual(stateB);

    const current = await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, {
      headers: headersFor(user),
    });
    expect(current.status).toBe(200);
    const currentBody = canvasResponseSchema.parse(await current.json());
    expect(currentBody.version).toBe(secondBody.version);
    expect(currentBody.state).toEqual(stateB);
    expect(currentBody.revisions.map((revision) => revision.message)).toEqual(["add db", "add api"]);

    const restored = await fetch(
      `${baseUrl}/api/projects/${projectId}/restore/${firstBody.revision.id}`,
      { method: "POST", headers: headersFor(user, true) },
    );
    expect(restored.status).toBe(201);
    const restoredBody = revisionResponseSchema.parse(await restored.json());
    expect(restoredBody.restoredFrom).toBe(firstBody.revision.id);
    expect(restoredBody.revision.state).toEqual(stateA);

    const afterRestore = canvasResponseSchema.parse(
      await (await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, { headers: headersFor(user) })).json(),
    );
    expect(afterRestore.state).toEqual(stateA);
    expect(afterRestore.version).toBe(restoredBody.revision.id);
    expect(afterRestore.revisions).toHaveLength(3);
  });

  it("returns 409 for a stale version and keeps the winner's state", async () => {
    const user = await register("canvas-tabs@example.test");
    const projectId = await createProject(user, "Two tabs");

    const tabOne = canvasResponseSchema.parse(
      await (await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, { headers: headersFor(user) })).json(),
    );
    const tabTwo = canvasResponseSchema.parse(
      await (await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, { headers: headersFor(user) })).json(),
    );
    expect(tabOne.version).toBeNull();
    expect(tabTwo.version).toBeNull();

    const saved = await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, {
      method: "PUT",
      headers: headersFor(user, true),
      body: JSON.stringify({ state: stateA, version: tabOne.version }),
    });
    expect(saved.status).toBe(201);
    const winner = canvasSaveResponseSchema.parse(await saved.json());

    const stale = await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, {
      method: "PUT",
      headers: headersFor(user, true),
      body: JSON.stringify({ state: stateB, version: tabTwo.version }),
    });
    expect(stale.status).toBe(409);
    const conflict = versionConflictSchema.parse(await stale.json());
    expect(conflict.currentVersion).toBe(winner.version);
    expect(conflict.currentState).toEqual(stateA);

    const latest = canvasResponseSchema.parse(
      await (await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, { headers: headersFor(user) })).json(),
    );
    expect(latest.state).toEqual(stateA);

    // After reloading, the second tab can save against the new version.
    const retried = await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, {
      method: "PUT",
      headers: headersFor(user, true),
      body: JSON.stringify({ state: stateB, version: latest.version }),
    });
    expect(retried.status).toBe(201);
  });

  it("drops dangling edges and self-loops when a node is deleted", async () => {
    const user = await register("canvas-edges@example.test");
    const projectId = await createProject(user, "Edge cleanup");

    const saved = await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, {
      method: "PUT",
      headers: headersFor(user, true),
      body: JSON.stringify({
        state: {
          version: 1,
          nodes: [{ id: "svc-1", kind: "service", name: "API" }],
          edges: [
            { id: "loop", from: "svc-1", to: "svc-1", protocol: "http" },
            { id: "dangling", from: "svc-1", to: "deleted-node", protocol: "sql" },
          ],
          decisions: [],
          entities: [],
        },
        version: null,
      }),
    });
    expect(saved.status).toBe(201);
    const body = canvasSaveResponseSchema.parse(await saved.json());
    expect(body.revision.state.edges).toEqual([]);
    expect(body.droppedEdges).toBe(2);

    const read = canvasResponseSchema.parse(
      await (await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, { headers: headersFor(user) })).json(),
    );
    expect(read.state?.edges).toEqual([]);
  });

  it("returns 400, 401, 403 and 404 for invalid or foreign requests", async () => {
    const alice = await register("canvas-alice@example.test");
    const bob = await register("canvas-bob@example.test");
    const projectId = await createProject(alice, "Private canvas");

    const missingVersion = await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, {
      method: "PUT",
      headers: headersFor(alice, true),
      body: JSON.stringify({ state: stateA }),
    });
    expect(missingVersion.status).toBe(400);
    expect(errorEnvelopeSchema.parse(await missingVersion.json()).code).toBe("invalid_request");

    const invalidState = await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, {
      method: "PUT",
      headers: headersFor(alice, true),
      body: JSON.stringify({ state: { nodes: [] }, version: null }),
    });
    expect(invalidState.status).toBe(400);
    expect(errorEnvelopeSchema.parse(await invalidState.json()).code).toBe("invalid_state");

    const unauthenticated = await fetch(`${baseUrl}/api/projects/${projectId}/canvas`);
    expect(unauthenticated.status).toBe(401);

    const forbidden = await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, {
      headers: headersFor(bob),
    });
    expect(forbidden.status).toBe(403);
    expect(errorEnvelopeSchema.parse(await forbidden.json()).code).toBe("forbidden");

    const missing = await fetch(`${baseUrl}/api/projects/no-such-project/canvas`, {
      headers: headersFor(alice),
    });
    expect(missing.status).toBe(404);
    expect(errorEnvelopeSchema.parse(await missing.json()).code).toBe("not_found");
  });
});
