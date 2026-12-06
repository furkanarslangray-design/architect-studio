/**
 * `/mcp` — the four MCP tools over the Streamable HTTP transport.
 *
 * **Stateless on purpose.** One server and one transport per request means no
 * session table, no idle map to leak, correct behaviour behind any number of
 * instances, and a re-authentication on every call. A stateless transport may
 * serve exactly one request, so nothing here is cached between calls.
 *
 * `GET` would open a server-initiated SSE stream that this deployment never
 * pushes to, and `DELETE` would answer 200 for a session that does not exist;
 * both are refused with 405 (and `Allow: POST`) instead.
 *
 * The transport must consume the request body itself: parsing it here would
 * leave the transport waiting on a stream that is already drained.
 */

import type { IncomingMessage, ServerResponse } from "node:http";

import type { ObjectStore } from "@architect-studio/cloud";
import type { ToolBilling } from "@architect-studio/mcp";
import type { Plan } from "./auth";
import { HttpError } from "./http";

export interface McpHttpContext {
  userId: string;
  plan: Plan;
  locale?: string;
  /** Object storage for `architect_generate`; absent keeps the local file path. */
  storage?: ObjectStore;
  presignSeconds?: number;
  /** Entitlement gate and usage meter for the tool calls. */
  billing?: ToolBilling;
}

export async function serveMcpHttp(
  request: IncomingMessage,
  response: ServerResponse,
  context: McpHttpContext,
): Promise<void> {
  if (request.method !== "POST") {
    throw new HttpError(405, {
      message: "Method not allowed: /mcp is stateless and accepts POST only",
      code: "method_not_allowed",
      headers: { Allow: "POST" },
    });
  }

  // Loaded lazily: a local server that never sees `/mcp` does not pay for the
  // SDK or the tool implementations.
  const [{ createMcpServer }, { StreamableHTTPServerTransport }] = await Promise.all([
    import("@architect-studio/mcp"),
    import("@modelcontextprotocol/sdk/server/streamableHttp.js"),
  ]);

  const server = createMcpServer({
    userId: context.userId,
    plan: context.plan,
    locale: context.locale,
    storage: context.storage,
    presignSeconds: context.presignSeconds,
    billing: context.billing,
  });
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });

  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    void transport.close().catch(() => undefined);
    void server.close().catch(() => undefined);
  };
  response.once("close", cleanup);

  try {
    await server.connect(transport);
    await transport.handleRequest(request, response);
  } finally {
    // A request that never ends the response (a client hang-up) still releases
    // the per-request server; `cleanup` is idempotent.
    if (response.writableEnded) cleanup();
  }
}
