import { HttpError } from "../http";
import { serveMcpHttp } from "../mcp-http";
import { assertScope } from "./shared";
import type { RouteScope } from "./types";

/** Streamable HTTP MCP endpoint. */
export async function handleMcpRoutes(scope: RouteScope): Promise<boolean> {
  const { request, response, pathname, requestId, context, runtime: rt } = scope;
  if (pathname !== "/mcp") return false;

  if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
  // Every MCP tool acts for the account (generates, scans, records usage).
  assertScope(context, "architect:write");
  const plan = await rt.billing.planFor(context.userId, context.plan);
  // The transport reads the request stream itself; buffering it first hangs.
  await serveMcpHttp(request, response, {
    userId: context.userId,
    plan,
    storage: rt.objectStore,
    presignSeconds: rt.presignSeconds,
    billing: {
      authorize: (tool) => rt.billing.authorize({ userId: context.userId, plan, requestId }, tool),
      record: (tool, meta) => rt.billing.record(context.userId, tool, meta),
    },
  });
  return true;
}
