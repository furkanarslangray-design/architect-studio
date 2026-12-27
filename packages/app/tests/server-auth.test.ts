import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { parseState } from "@architect-studio/core";

import { createMemoryAuthStore } from "../src/auth-store";
import { pkceChallenge } from "../src/oauth";
import { createServer } from "../src/server";

/**
 * The OAuth server and the key registry are exercised as an MCP client sees
 * them: over HTTP, with redirects inspected instead of followed and one
 * injectable GitHub stub, so no network call leaves the process.
 */
const ISSUER = "https://auth.example.test";
const CALLBACK = "http://127.0.0.1:4123/callback";
const VERIFIER = "http-verifier-".padEnd(60, "y");
const CHALLENGE = pkceChallenge(VERIFIER);
const CHALLENGE_METHODS = "S256";

const state = parseState({
  version: 1,
  nodes: [{ id: "svc-1", kind: "service", name: "Storefront API" }],
});

/** Two GitHub accounts, picked by the authorization code the test passes. */
let githubCode = "";
const fakeGithub = (async (input: unknown, init?: { body?: unknown }) => {
  const url = typeof input === "string" ? input : String((input as { url?: string })?.url ?? "");
  if (url.includes("/login/oauth/access_token")) {
    const body = typeof init?.body === "string" ? (JSON.parse(init.body) as { code?: string }) : {};
    githubCode = body.code ?? "";
    return new Response(JSON.stringify({ access_token: "gh-token" }), { status: 200 });
  }
  const account = githubCode === "gh-bob" ? { id: 9002, login: "bob" } : { id: 9001, login: "alice" };
  return new Response(JSON.stringify(account), { status: 200 });
}) as unknown as typeof fetch;

let server: Server;
let baseUrl = "";

beforeAll(async () => {
  server = createServer({
    rateLimitPerMinute: 0,
    auth: {
      issuerUrl: ISSUER,
      store: createMemoryAuthStore(),
      github: { clientId: "gh-id", clientSecret: "gh-secret", fetchImpl: fakeGithub },
    },
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

async function registerClient(name = "http test client"): Promise<{ client_id: string }> {
  const response = await fetch(`${baseUrl}/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_name: name, redirect_uris: [CALLBACK] }),
  });
  expect(response.status).toBe(201);
  return (await response.json()) as { client_id: string };
}

/** Runs authorization_code end to end and returns the tokens GitHub would issue. */
async function accessToken(
  code = "gh-alice",
  scope = "architect:read architect:write",
): Promise<{ token: string; clientId: string }> {
  const client = await registerClient();
  const authorizeUrl = new URL(`${baseUrl}/authorize`);
  authorizeUrl.search = new URLSearchParams({
    response_type: "code",
    client_id: client.client_id,
    redirect_uri: CALLBACK,
    code_challenge: CHALLENGE,
    code_challenge_method: CHALLENGE_METHODS,
    scope,
    state: "client-state",
  }).toString();

  const authorize = await fetch(authorizeUrl, { redirect: "manual" });
  expect(authorize.status).toBe(302);
  const github = new URL(authorize.headers.get("location") ?? "");
  expect(github.origin).toBe("https://github.com");
  expect(github.searchParams.get("state")).toBeTruthy();

  const callback = await fetch(
    `${baseUrl}/oauth/callback?code=${code}&state=${encodeURIComponent(github.searchParams.get("state")!)}`,
    { redirect: "manual" },
  );
  expect(callback.status).toBe(302);
  const redirect = new URL(callback.headers.get("location") ?? "");
  expect(redirect.origin + redirect.pathname).toBe(CALLBACK);
  expect(redirect.searchParams.get("state")).toBe("client-state");

  const token = await fetch(`${baseUrl}/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: redirect.searchParams.get("code") ?? "",
      code_verifier: VERIFIER,
      client_id: client.client_id,
      redirect_uri: CALLBACK,
    }),
  });
  expect(token.status).toBe(200);
  const tokens = (await token.json()) as { access_token: string; token_type: string; scope: string };
  expect(tokens.token_type).toBe("Bearer");
  expect(tokens.scope).toBe(scope);
  return { token: tokens.access_token, clientId: client.client_id };
}

describe("HTTP auth", () => {
  it("answers 401 with discovery metadata for a missing bearer token", async () => {
    const response = await fetch(`${baseUrl}/api/projects`);
    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toBe(
      `Bearer resource_metadata="${ISSUER}/.well-known/oauth-protected-resource"`,
    );
    expect(await response.json()).toMatchObject({ error: "Unauthorized", code: "unauthorized", requestId: expect.any(String) });

    const resource = await fetch(`${baseUrl}/.well-known/oauth-protected-resource`);
    expect(resource.status).toBe(200);
    expect(await resource.json()).toMatchObject({ resource: ISSUER, authorization_servers: [ISSUER] });

    const authorizationServer = await fetch(`${baseUrl}/.well-known/oauth-authorization-server`);
    expect(authorizationServer.status).toBe(200);
    expect(await authorizationServer.json()).toMatchObject({
      issuer: ISSUER,
      token_endpoint: `${ISSUER}/token`,
      code_challenge_methods_supported: ["S256"],
    });

    const unknown = await fetch(`${baseUrl}/.well-known/nope`);
    expect(unknown.status).toBe(404);
  });

  it("registers dynamic clients and refuses a non-loopback http redirect", async () => {
    const client = await registerClient("laptop mcp");
    expect(client.client_id).toMatch(/^arch_client_/);

    const rejected = await fetch(`${baseUrl}/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ redirect_uris: ["http://example.com/cb"] }),
    });
    expect(rejected.status).toBe(400);
    expect(await rejected.json()).toMatchObject({ error: "invalid_redirect_uri" });
  });

  it("rejects unsupported grants at the token endpoint", async () => {
    const response = await fetch(`${baseUrl}/token`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "password", username: "a", password: "b" }),
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: "unsupported_grant_type" });
  });

  it("issues, lists and revokes api keys with the token from the full flow", async () => {
    const { token } = await accessToken();

    const empty = await fetch(`${baseUrl}/api/keys`, { headers: { authorization: `Bearer ${token}` } });
    expect(empty.status).toBe(200);
    expect(await empty.json()).toEqual({ keys: [] });

    const created = await fetch(`${baseUrl}/api/keys`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ name: "laptop" }),
    });
    expect(created.status).toBe(201);
    const issued = (await created.json()) as {
      token: string;
      key: { id: string; name: string; prefix: string; revokedAt: string | null };
    };
    expect(issued.token).toMatch(/^arch_live_/);
    expect(issued.key.name).toBe("laptop");
    expect(JSON.stringify(issued.key)).not.toContain(issued.token);

    const listed = await fetch(`${baseUrl}/api/keys`, {
      headers: { authorization: `Bearer ${issued.token}` },
    });
    expect(listed.status).toBe(200);
    const listedBody = (await listed.json()) as { keys: { id: string }[] };
    expect(listedBody.keys.map((key) => key.id)).toEqual([issued.key.id]);
    // The hash never leaves the process.
    expect(JSON.stringify(listedBody)).not.toContain(issued.token.slice(12));

    const revoked = await fetch(`${baseUrl}/api/keys/${issued.key.id}`, {
      method: "DELETE",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(revoked.status).toBe(200);
    expect(await revoked.json()).toEqual({ revoked: true });

    // DELETE is idempotent for an existing key: it is already unusable.
    const again = await fetch(`${baseUrl}/api/keys/${issued.key.id}`, {
      method: "DELETE",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(again.status).toBe(200);
    const unknown = await fetch(`${baseUrl}/api/keys/${crypto.randomUUID()}`, {
      method: "DELETE",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(unknown.status).toBe(404);

    const rejected = await fetch(`${baseUrl}/api/projects`, {
      headers: { authorization: `Bearer ${issued.token}` },
    });
    expect(rejected.status).toBe(401);
  });

  it("keeps every project inside the account that created it", async () => {
    const alice = await accessToken("gh-alice");
    const bob = await accessToken("gh-bob");
    const auth = (token: string) => ({ authorization: `Bearer ${token}` });

    const created = await fetch(`${baseUrl}/api/projects`, {
      method: "POST",
      headers: { ...auth(alice.token), "content-type": "application/json" },
      body: JSON.stringify({ name: "Alice only" }),
    });
    expect(created.status).toBe(201);
    const projectId = ((await created.json()) as { project: { id: string } }).project.id;

    const aliceList = await fetch(`${baseUrl}/api/projects`, { headers: auth(alice.token) });
    expect(((await aliceList.json()) as { projects: { id: string }[] }).projects.map((item) => item.id)).toEqual([
      projectId,
    ]);

    // Bob is signed in too, and sees an empty account.
    const bobList = await fetch(`${baseUrl}/api/projects`, { headers: auth(bob.token) });
    expect(bobList.status).toBe(200);
    expect(((await bobList.json()) as { projects: unknown[] }).projects).toEqual([]);

    // Reading, writing, listing revisions and restoring are all 403 for him: the
    // id exists, it is just not his, and the answer says which of the two it is.
    expect((await fetch(`${baseUrl}/api/projects/${projectId}`, { headers: auth(bob.token) })).status).toBe(403);
    expect(
      (await fetch(`${baseUrl}/api/projects/${projectId}/revisions`, { headers: auth(bob.token) })).status,
    ).toBe(403);
    const bobRevision = await fetch(`${baseUrl}/api/projects/${projectId}/revisions`, {
      method: "POST",
      headers: { ...auth(bob.token), "content-type": "application/json" },
      body: JSON.stringify({ state, message: "not mine" }),
    });
    expect(bobRevision.status).toBe(403);
    const bobRestore = await fetch(`${baseUrl}/api/projects/${projectId}/restore/whatever`, {
      method: "POST",
      headers: auth(bob.token),
    });
    // Restore names a revision that does not exist; the project check runs first.
    expect(bobRestore.status).toBe(403);

    // Alice is unaffected: the rejected writes left nothing behind.
    const aliceRevision = await fetch(`${baseUrl}/api/projects/${projectId}/revisions`, {
      method: "POST",
      headers: { ...auth(alice.token), "content-type": "application/json" },
      body: JSON.stringify({ state, message: "mine" }),
    });
    expect(aliceRevision.status).toBe(201);
    const detail = (await (
      await fetch(`${baseUrl}/api/projects/${projectId}`, { headers: auth(alice.token) })
    ).json()) as { revisions: { message: string }[]; packages: number };
    expect(detail.revisions.map((item) => item.message)).toEqual(["mine"]);
    expect(detail.packages).toBe(0);

    // A key authenticates its owner's tenant, not a shared one.
    const issued = (await (
      await fetch(`${baseUrl}/api/keys`, {
        method: "POST",
        headers: { ...auth(alice.token), "content-type": "application/json" },
        body: JSON.stringify({ name: "alice laptop" }),
      })
    ).json()) as { token: string };
    const viaKey = await fetch(`${baseUrl}/api/projects`, { headers: auth(issued.token) });
    expect(((await viaKey.json()) as { projects: { id: string }[] }).projects.map((item) => item.id)).toEqual([
      projectId,
    ]);
  });

  it("refuses writes from a read-only token with 403 insufficient_scope", async () => {
    const { token } = await accessToken("gh-alice", "architect:read");
    const auth = { authorization: `Bearer ${token}` };

    // Reads pass with the read scope.
    expect((await fetch(`${baseUrl}/api/projects`, { headers: auth })).status).toBe(200);
    expect((await fetch(`${baseUrl}/api/keys`, { headers: auth })).status).toBe(200);

    const keyPost = await fetch(`${baseUrl}/api/keys`, {
      method: "POST",
      headers: { ...auth, "content-type": "application/json" },
      body: JSON.stringify({ name: "not allowed" }),
    });
    expect(keyPost.status).toBe(403);
    expect(await keyPost.json()).toMatchObject({ code: "insufficient_scope" });

    const projectPost = await fetch(`${baseUrl}/api/projects`, {
      method: "POST",
      headers: { ...auth, "content-type": "application/json" },
      body: JSON.stringify({ name: "not allowed" }),
    });
    expect(projectPost.status).toBe(403);
    expect(await projectPost.json()).toMatchObject({ code: "insufficient_scope" });

    const mcpPost = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { ...auth, "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    expect(mcpPost.status).toBe(403);
    expect(await mcpPost.json()).toMatchObject({ code: "insufficient_scope" });
  });

  it("keeps the local single-user mode when no issuer is configured", async () => {
    const local = createServer({ rateLimitPerMinute: 0 });
    await new Promise<void>((resolve) => local.listen(0, "127.0.0.1", () => resolve()));
    const localUrl = `http://127.0.0.1:${(local.address() as AddressInfo).port}`;
    try {
      const register = await fetch(`${localUrl}/register`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ redirect_uris: [CALLBACK] }),
      });
      expect(register.status).toBe(404);
      expect(await register.json()).toMatchObject({ code: "auth_disabled" });

      const projects = await fetch(`${localUrl}/api/projects`);
      expect(projects.status).toBe(200);
    } finally {
      await new Promise<void>((resolve, reject) => local.close((error) => (error ? reject(error) : resolve())));
    }
  });
});
