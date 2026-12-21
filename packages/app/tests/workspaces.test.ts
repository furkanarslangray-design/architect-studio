import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  errorEnvelopeSchema,
  workspaceDeletedSchema,
  workspaceDetailSchema,
  workspaceResponseSchema,
  workspacesResponseSchema,
} from "../src/contract";
import { createMemoryAuthStore } from "../src/auth-store";
import { createServer } from "../src/server";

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
      sessionSecret: "workspace-test-secret",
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

async function request(
  user: UserSession,
  method: string,
  path: string,
  body?: unknown,
): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: headersFor(user, method !== "GET"),
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

describe("workspace endpoints", () => {
  it("lists an empty account meaningfully and supports create, rename and delete", async () => {
    const user = await register("workspace-owner@example.test");

    const emptyResponse = await request(user, "GET", "/api/workspaces");
    expect(emptyResponse.status).toBe(200);
    expect(workspacesResponseSchema.parse(await emptyResponse.json())).toEqual({
      workspaces: [],
      count: 0,
      empty: true,
      mode: "memory",
    });

    const createdResponse = await request(user, "POST", "/api/workspaces", { name: "  Orders API  " });
    expect(createdResponse.status).toBe(201);
    const created = workspaceResponseSchema.parse(await createdResponse.json());
    expect(created.workspace.name).toBe("Orders API");

    const listed = workspacesResponseSchema.parse(
      await (await request(user, "GET", "/api/workspaces")).json(),
    );
    expect(listed.empty).toBe(false);
    expect(listed.count).toBe(1);
    expect(listed.workspaces.map((item) => item.id)).toEqual([created.workspace.id]);

    const detail = workspaceDetailSchema.parse(
      await (await request(user, "GET", `/api/workspaces/${created.workspace.id}`)).json(),
    );
    expect(detail.workspace.name).toBe("Orders API");
    expect(detail.revisions).toEqual([]);

    const renamedResponse = await request(user, "PATCH", `/api/workspaces/${created.workspace.id}`, {
      name: "Orders Platform",
    });
    expect(renamedResponse.status).toBe(200);
    expect(workspaceResponseSchema.parse(await renamedResponse.json()).workspace.name).toBe(
      "Orders Platform",
    );

    const deletedResponse = await request(user, "DELETE", `/api/workspaces/${created.workspace.id}`);
    expect(deletedResponse.status).toBe(200);
    expect(workspaceDeletedSchema.parse(await deletedResponse.json())).toEqual({
      deleted: true,
      workspaceId: created.workspace.id,
    });

    const afterDelete = await request(user, "GET", `/api/workspaces/${created.workspace.id}`);
    expect(afterDelete.status).toBe(404);
    expect(errorEnvelopeSchema.parse(await afterDelete.json()).code).toBe("not_found");

    const emptyAgain = workspacesResponseSchema.parse(
      await (await request(user, "GET", "/api/workspaces")).json(),
    );
    expect(emptyAgain).toMatchObject({ workspaces: [], count: 0, empty: true });
  });

  it("removes revisions together with a deleted workspace", async () => {
    const user = await register("workspace-cascade@example.test");
    const created = workspaceResponseSchema.parse(
      await (
        await request(user, "POST", "/api/workspaces", { name: "Revisions" })
      ).json(),
    );
    const workspaceId = created.workspace.id;
    const saved = await request(user, "POST", `/api/projects/${workspaceId}/revisions`, {
      state: { version: 1, nodes: [{ id: "svc", kind: "service", name: "API" }] },
    });
    expect(saved.status).toBe(201);

    expect((await request(user, "DELETE", `/api/workspaces/${workspaceId}`)).status).toBe(200);
    expect((await request(user, "GET", `/api/projects/${workspaceId}`)).status).toBe(404);
  });

  it("enforces per-user ownership and validates requests", async () => {
    const alice = await register("workspace-alice@example.test");
    const bob = await register("workspace-bob@example.test");
    const created = workspaceResponseSchema.parse(
      await (await request(alice, "POST", "/api/workspaces", { name: "Alice only" })).json(),
    );
    const workspaceId = created.workspace.id;

    const invalidCreate = await request(alice, "POST", "/api/workspaces", { name: "   " });
    expect(invalidCreate.status).toBe(400);
    expect(errorEnvelopeSchema.parse(await invalidCreate.json()).code).toBe("invalid_name");

    const invalidRename = await request(alice, "PATCH", `/api/workspaces/${workspaceId}`, {
      name: "x".repeat(81),
    });
    expect(invalidRename.status).toBe(400);
    expect(errorEnvelopeSchema.parse(await invalidRename.json()).code).toBe("invalid_name");

    const unauthenticated = await fetch(`${baseUrl}/api/workspaces`);
    expect(unauthenticated.status).toBe(401);

    const forbiddenGet = await request(bob, "GET", `/api/workspaces/${workspaceId}`);
    expect(forbiddenGet.status).toBe(403);
    expect(errorEnvelopeSchema.parse(await forbiddenGet.json()).code).toBe("forbidden");

    const forbiddenRename = await request(bob, "PATCH", `/api/workspaces/${workspaceId}`, {
      name: "Bob was here",
    });
    expect(forbiddenRename.status).toBe(403);

    const forbiddenDelete = await request(bob, "DELETE", `/api/workspaces/${workspaceId}`);
    expect(forbiddenDelete.status).toBe(403);

    // Bob cannot see Alice's workspace and a missing id is still 404.
    const bobList = workspacesResponseSchema.parse(
      await (await request(bob, "GET", "/api/workspaces")).json(),
    );
    expect(bobList.workspaces).toEqual([]);
    const malformed = await request(bob, "GET", "/api/workspaces/no-such-workspace");
    expect(malformed.status).toBe(404);
    expect(errorEnvelopeSchema.parse(await malformed.json()).code).toBe("not_found");
  });
});
