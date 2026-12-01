import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

import { createApiKeyRegistry } from "../src/api-keys";
import { createMemoryAuthStore } from "../src/auth-store";
import { createServer } from "../src/server";

/**
 * `/mcp` is exercised by a real MCP client over a real socket: the point is that
 * the SDK's own transport, not a hand-rolled request, can initialize, list the
 * tools and call one, with a bearer token the server verifies.
 */
const ISSUER = "https://auth.example.test";

let server: Server;
let baseUrl = "";
let token = "";

beforeAll(async () => {
  const store = createMemoryAuthStore();
  server = createServer({ rateLimitPerMinute: 0, auth: { issuerUrl: ISSUER, store } });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  token = (await createApiKeyRegistry({ store }).issue("mcp-tenant", "http test")).token;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

describe("MCP over streamable HTTP", () => {
  it("initializes, lists the four tools and calls one with a bearer token", async () => {
    const client = new Client({ name: "mcp-http-test", version: "1.0.0" });
    const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
      requestInit: { headers: { authorization: `Bearer ${token}` } },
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

      const result = await client.callTool({
        name: "architect_preview",
        arguments: { idea: "postgres orders api with redis events", demo: true },
      });
      expect(result.isError).toBeFalsy();
      const payload = JSON.parse((result.content as { text: string }[])[0].text) as {
        diagram: string;
        validation: { ok: boolean };
      };
      expect(payload.diagram).toContain("flowchart");
      expect(payload.validation.ok).toBe(true);
    } finally {
      await client.close();
    }
  }, 30_000);

  it("answers 401 with a challenge before the transport sees the request", async () => {
    const response = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { accept: "application/json, text/event-stream", "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "anonymous", version: "1.0.0" },
        },
      }),
    });
    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toBe(
      `Bearer resource_metadata="${ISSUER}/.well-known/oauth-protected-resource"`,
    );
  });

  it("rejects GET and DELETE because the transport is stateless", async () => {
    const get = await fetch(`${baseUrl}/mcp`, {
      headers: { authorization: `Bearer ${token}`, accept: "text/event-stream" },
    });
    expect(get.status).toBe(405);
    expect(get.headers.get("allow")).toBe("POST");
    expect(await get.json()).toMatchObject({ code: "method_not_allowed" });

    const del = await fetch(`${baseUrl}/mcp`, {
      method: "DELETE",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(del.status).toBe(405);
  });
});
