import { createServer as createHttpServer, type Server } from "node:http";
import { createServer as createNetServer, type AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

import { createMemoryAuthStore } from "../src/auth-store";
import { pkceChallenge } from "../src/oauth";
import { createServer } from "../src/server";

/**
 * The whole remote flow over real sockets: our server redirects to a fake
 * GitHub that actually serves HTTP on a loopback port, approves the
 * authorization, bounces back to `/oauth/callback`, which exchanges the code
 * for a GitHub token and looks the account up — all through `fetch`, with no
 * injected stub. The access token from `/token` then has to work on `/mcp`.
 */
const VERIFIER = "live-verifier-".padEnd(60, "v");
const CHALLENGE = pkceChallenge(VERIFIER);
const CALLBACK = "http://127.0.0.1:4455/callback";

interface GithubCall {
  method: string;
  path: string;
  query: Record<string, string>;
  authorization: string | null;
  body: string;
}

let github: Server;
let githubBase = "";
let server: Server;
let appBase = "";
const calls: GithubCall[] = [];

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createNetServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address() as AddressInfo;
      probe.close(() => resolve(address.port));
    });
  });
}

beforeAll(async () => {
  // A GitHub stand-in that approves whoever arrives, like the real one does
  // after a sign-in.
  github = createHttpServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const body = Buffer.concat(chunks).toString("utf8");
    calls.push({
      method: request.method ?? "",
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      authorization: request.headers.authorization ?? null,
      body,
    });

    const json = (payload: unknown) => {
      const text = JSON.stringify(payload);
      response.writeHead(200, {
        "content-type": "application/json",
        "content-length": String(Buffer.byteLength(text)),
      });
      response.end(text);
    };

    if (url.pathname === "/login/oauth/authorize") {
      const redirect = new URL(url.searchParams.get("redirect_uri") ?? "");
      redirect.searchParams.set("code", "gh-live-code");
      redirect.searchParams.set("state", url.searchParams.get("state") ?? "");
      response.writeHead(302, { location: redirect.toString() });
      response.end();
      return;
    }
    if (url.pathname === "/login/oauth/access_token") return json({ access_token: "gh-access-token" });
    if (url.pathname === "/user") return json({ id: 6742, login: "octocat" });
    response.writeHead(404, { "content-type": "application/json" });
    response.end(JSON.stringify({ message: "not found" }));
  });
  await new Promise<void>((resolve) => github.listen(0, "127.0.0.1", () => resolve()));
  githubBase = `http://127.0.0.1:${(github.address() as AddressInfo).port}`;

  // The issuer is this server, so the redirect back to `/oauth/callback` is a
  // real request the test can follow.
  const port = await freePort();
  appBase = `http://127.0.0.1:${port}`;
  server = createServer({
    rateLimitPerMinute: 0,
    auth: {
      issuerUrl: appBase,
      store: createMemoryAuthStore(),
      github: {
        clientId: "gh-client",
        clientSecret: "gh-secret",
        authorizeUrl: `${githubBase}/login/oauth/authorize`,
        tokenUrl: `${githubBase}/login/oauth/access_token`,
        userUrl: `${githubBase}/user`,
      },
    },
  });
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", () => resolve()));
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  await new Promise<void>((resolve, reject) => github.close((error) => (error ? reject(error) : resolve())));
});

describe("live oauth flow", () => {
  it("goes authorize -> github -> callback -> token -> /mcp", async () => {
    const registration = await fetch(`${appBase}/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ client_name: "live client", redirect_uris: [CALLBACK] }),
    });
    expect(registration.status).toBe(201);
    const { client_id: clientId } = (await registration.json()) as { client_id: string };

    const authorize = new URL(`${appBase}/authorize`);
    authorize.search = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      redirect_uri: CALLBACK,
      code_challenge: CHALLENGE,
      code_challenge_method: "S256",
      scope: "architect:read architect:write",
      state: "client-state",
    }).toString();

    const redirect = await fetch(authorize, { redirect: "manual" });
    expect(redirect.status).toBe(302);
    const githubAuthorize = new URL(redirect.headers.get("location") ?? "");
    expect(githubAuthorize.origin).toBe(githubBase);
    expect(githubAuthorize.searchParams.get("client_id")).toBe("gh-client");
    expect(githubAuthorize.searchParams.get("redirect_uri")).toBe(`${appBase}/oauth/callback`);

    // GitHub answers with a redirect to our callback, exactly as the real one does.
    const approved = await fetch(githubAuthorize, { redirect: "manual" });
    expect(approved.status).toBe(302);
    const callbackUrl = new URL(approved.headers.get("location") ?? "");
    expect(callbackUrl.origin + callbackUrl.pathname).toBe(`${appBase}/oauth/callback`);
    expect(callbackUrl.searchParams.get("code")).toBe("gh-live-code");

    const callback = await fetch(callbackUrl, { redirect: "manual" });
    expect(callback.status).toBe(302);
    const back = new URL(callback.headers.get("location") ?? "");
    expect(back.origin + back.pathname).toBe(CALLBACK);
    expect(back.searchParams.get("state")).toBe("client-state");
    const code = back.searchParams.get("code") ?? "";
    expect(code).not.toBe("");

    // The server really called the fake GitHub over the network, twice.
    const exchange = calls.find((call) => call.path === "/login/oauth/access_token");
    expect(exchange?.method).toBe("POST");
    expect(JSON.parse(exchange?.body ?? "{}")).toMatchObject({ code: "gh-live-code", client_id: "gh-client" });
    const lookup = calls.find((call) => call.path === "/user");
    expect(lookup?.authorization).toBe("Bearer gh-access-token");

    const tokenResponse = await fetch(`${appBase}/token`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        code_verifier: VERIFIER,
        client_id: clientId,
        redirect_uri: CALLBACK,
      }),
    });
    expect(tokenResponse.status).toBe(200);
    const tokens = (await tokenResponse.json()) as { access_token: string; scope: string };
    expect(tokens.access_token).toMatch(/^arch_at_/);

    // The token minted by that flow is what a remote MCP client will use.
    const client = new Client({ name: "live-client", version: "1.0.0" });
    const transport = new StreamableHTTPClientTransport(new URL(`${appBase}/mcp`), {
      requestInit: { headers: { authorization: `Bearer ${tokens.access_token}` } },
    });
    try {
      await client.connect(transport);
      const tools = await client.listTools();
      expect(tools.tools.map((tool) => tool.name).sort()).toEqual([
        "architect_generate",
        "architect_preview",
        "architect_reverse_engineer",
        "architect_validate",
      ]);
    } finally {
      await client.close();
    }
  }, 60_000);
});
