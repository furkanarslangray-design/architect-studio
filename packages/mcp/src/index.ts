#!/usr/bin/env node
import type { ObjectStore } from "@architect-studio/cloud";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  architectGenerate,
  architectPreview,
  architectReverseEngineer,
  architectValidate,
  paymentRequiredFailure,
  TOOL_SUMMARIES,
  type ToolBilling,
  type ToolResult,
} from "./tools";

export const MCP_SERVER_VERSION = "2.10.0";
export type { ToolBilling, ToolResult } from "./tools";

/**
 * Who a server instance serves. The stdio entry passes nothing and stays the
 * local user; `/mcp` passes the resolved tenant of the authenticated request.
 * Construction does no I/O, so one instance per request is the cheapest way to
 * keep tenants apart: nothing mutable is shared between users.
 */
export interface McpRequestContext {
  userId: string;
  plan: string;
  locale?: string;
  /** When present, `architect_generate` uploads the ZIP instead of writing it. */
  storage?: ObjectStore;
  /** Presigned download lifetime; the store clamps it. */
  presignSeconds?: number;
  /** Entitlement gate and meter; absent on stdio, where nothing is metered. */
  billing?: ToolBilling;
}

// The SDK enforces these shapes for transport; every handler re-validates with
// the same bounds in `security.ts` (strict objects, unknown fields rejected).
const locale = z.string().max(8).describe("Output language: en, tr, de, es, fr, pt, ja or zh").optional();
const runtime = {
  demo: z.boolean().optional().describe("Use the deterministic demo producer instead of an LLM call"),
  locale,
  apiKey: z.string().max(4_096).optional().describe("BYOK OpenAI-compatible key; never persisted"),
  baseUrl: z.string().max(2_048).optional().describe("OpenAI-compatible base URL"),
  model: z.string().max(200).optional().describe("Model name"),
};

/**
 * Registration is intentionally untyped at the SDK boundary: the SDK's
 * conditional generics over zod schemas can exceed the TypeScript instantiation
 * limit, while the tool handlers validate their own inputs at runtime.
 */
function register(
  server: McpServer,
  name: keyof typeof TOOL_SUMMARIES,
  inputSchema: z.ZodRawShape,
  handler: (args: any) => Promise<ToolResult>,
  billing?: ToolBilling,
): void {
  (server.registerTool as any)(
    name,
    { title: name, description: TOOL_SUMMARIES[name], inputSchema },
    async (args: any) => {
      if (!billing) return handler(args);
      const startedAt = Date.now();
      // Authentication already happened (a 401 is answered by the transport);
      // the gate only decides between "run it" and "payment_required".
      const decision = await billing.authorize(name);
      if (!decision.ok) return paymentRequiredFailure(decision);
      const result = await handler(args);
      const text = result.content?.map((item) => item.text).join(" ") ?? "";
      const killedOrTimedOut = /timed out|timeout|aborted|killed|memory limit|file limit|scan stopped|exceeded/i.test(text);
      // A successful call is billable; so is a killed/aborted run, otherwise a
      // hostile job could retry for free. A metering failure never fails a call.
      if (!result.isError || killedOrTimedOut) {
        await billing
          .record(name, { durationMs: Date.now() - startedAt, ...(result.isError ? { failed: true } : {}) })
          .catch(() => undefined);
      }
      return result;
    },
  );
}

export function createMcpServer(context?: McpRequestContext): McpServer {
  const server = new McpServer({ name: "architect-studio", version: MCP_SERVER_VERSION });

  register(
    server,
    "architect_generate",
    {
      idea: z.string().max(20_000).optional().describe("Natural-language architecture idea"),
      state: z.unknown().optional().describe("Existing ArchState JSON"),
      ...runtime,
      webSearch: z.boolean().optional().describe("Augment the idea with live web search references"),
      packageManager: z.enum(["pnpm", "npm", "yarn", "bun"]).optional(),
      testRunner: z.enum(["vitest", "jest", "node"]).optional(),
      outputPath: z
        .string()
        .max(4_096)
        .optional()
        .describe("ZIP path inside the working directory (default out/agent-package.zip)"),
    },
    (args) => architectGenerate(args, context),
    context?.billing,
  );

  register(
    server,
    "architect_preview",
    {
      idea: z.string().max(20_000).optional().describe("Natural-language architecture idea"),
      state: z.unknown().optional().describe("Existing ArchState JSON"),
      ...runtime,
      webSearch: z.boolean().optional(),
      includeFiles: z.boolean().optional().describe("Include every generated artifact in the response"),
    },
    (args) => architectPreview(args, context),
    context?.billing,
  );

  register(
    server,
    "architect_validate",
    {
      files: z.record(z.string().max(1_024), z.string()).optional().describe("Map of artifact path to content"),
      state: z.unknown().optional().describe("Existing ArchState JSON"),
      locale,
    },
    (args) => architectValidate(args, context),
    context?.billing,
  );

  register(
    server,
    "architect_reverse_engineer",
    {
      path: z
        .string()
        .max(4_096)
        .describe("Repository path; must resolve inside REVERSE_ROOTS (default: working directory)"),
      maxFiles: z.number().int().positive().max(5_000).optional(),
      maxDepth: z.number().int().positive().max(16).optional(),
      useRea: z
        .boolean()
        .optional()
        .describe("Bridge morluto/rea when the `rea` CLI is installed; falls back to the built-in artifact analyzer"),
    },
    (args) => architectReverseEngineer(args),
    context?.billing,
  );

  return server;
}

async function main(): Promise<void> {
  const server = createMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // stdout is the JSON-RPC channel; diagnostics must go to stderr.
  console.error("architect-studio MCP server ready (stdio)");
}

// `pnpm mcp` runs this file as CommonJS through tsx, but the HTTP server bundles it
// into an ESM build where `module` does not exist: reading it there threw
// "module is not defined" and every `/mcp` request answered 500.
if (typeof module !== "undefined" && require.main === module) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : "MCP server failed");
    process.exit(1);
  });
}
