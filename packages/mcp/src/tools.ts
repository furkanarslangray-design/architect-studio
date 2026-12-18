import { createWriteStream, mkdirSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { pipeline } from "node:stream/promises";
import { storePackage, type ObjectStore } from "@architect-studio/cloud";
import { generateMermaid } from "@architect-studio/generators";
import { validateArtifacts } from "@architect-studio/validators";
import { buildPackage } from "@architect-studio/packager";
import { repoToState, repoToStateWithRea, summarizeReverse } from "@architect-studio/reverse";
import { safeParseState, type ArchState } from "@architect-studio/core";
import { gateMessage, type GateDecision, type GateDenied, type ToolName } from "@architect-studio/billing";
import type { Locale } from "@architect-studio/core";
import { runPipeline } from "../../app/src/pipeline";
import {
  LIMITS,
  McpToolError,
  createConcurrencyLimiter,
  generateInputSchema,
  parseStrict,
  previewInputSchema,
  resolveOutputPath,
  resolveReversePath,
  reverseInputSchema,
  safeFailure,
  validateInputSchema,
  withTimeout,
} from "./security";

export interface ToolContent {
  type: "text";
  text: string;
}

export interface ToolResult {
  content: ToolContent[];
  isError?: boolean;
  /** Machine-readable refusal or summary; MCP clients key off this. */
  structuredContent?: Record<string, unknown>;
}

/**
 * What a tool needs from billing: one check before the work, one row after it
 * succeeded. The server supplies it from the authenticated request.
 */
export interface ToolBilling {
  authorize(tool: ToolName): Promise<GateDecision>;
  record(tool: ToolName, meta?: Record<string, unknown>): Promise<void>;
}

/**
 * The tenant a tool call runs for. Absent on stdio, where the process is a
 * single local user; `/mcp` passes the authenticated account.
 */
export interface ToolContext {
  userId: string;
  plan: string;
  locale?: string;
  /** Hosted deployments store the ZIP and hand back a presigned URL. */
  storage?: ObjectStore;
  presignSeconds?: number;
  /** Entitlement gate and usage meter; absent keeps stdio unlimited. */
  billing?: ToolBilling;
}

/**
 * A refused call, in the shape `docs/mcp.md` documents: there is no HTTP status
 * inside an MCP tool result, so the reason has to be readable by a client.
 */
/**
 * One refusal shape for every surface. `structuredContent` carries the whole
 * quota decision a client needs to show a paywall: which plan, which action,
 * the limit, the count, when it resets and where to upgrade. The text twin is
 * for clients that render only content.
 */
export function paymentRequiredFailure(decision: GateDenied): ToolResult {
  const upgradeUrl = decision.checkoutUrl;
  const hint = upgradeUrl ? ` Upgrade: ${upgradeUrl}` : "";
  return {
    content: [{ type: "text", text: `payment_required: ${gateMessage(decision)}${hint}` }],
    isError: true,
    structuredContent: {
      code: "payment_required",
      reason: decision.reason,
      ...(decision.plan ? { plan: decision.plan } : {}),
      ...(decision.action ? { action: decision.action } : {}),
      ...(decision.limit !== undefined ? { limit: decision.limit } : {}),
      ...(decision.used !== undefined ? { used: decision.used } : {}),
      ...(decision.resetsAt ? { resetsAt: decision.resetsAt } : {}),
      ...(decision.upgrade ? { upgrade: decision.upgrade } : {}),
      ...(upgradeUrl ? { upgradeUrl, checkoutUrl: upgradeUrl } : {}),
    },
  };
}

/**
 * Expensive work is capped process-wide: reverse scans and package builds queue
 * rather than multiplying CPU and memory per concurrent client. A queued call
 * is still covered by its own timeout.
 */
const runExpensive = createConcurrencyLimiter(LIMITS.maxConcurrentTools);

export interface GenerateInput {
  idea?: string;
  state?: unknown;
  demo?: boolean;
  locale?: string;
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  packageManager?: "pnpm" | "npm" | "yarn" | "bun";
  testRunner?: "vitest" | "jest" | "node";
  outputPath?: string;
  webSearch?: boolean;
}

export interface PreviewInput {
  idea?: string;
  state?: unknown;
  demo?: boolean;
  locale?: string;
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  includeFiles?: boolean;
  webSearch?: boolean;
}

export interface ValidateInput {
  files?: Record<string, string>;
  state?: unknown;
  locale?: string;
}

export interface ReverseEngineerInput {
  path: string;
  maxFiles?: number;
  maxDepth?: number;
  /** Bridge morluto/rea (or the built-in artifact analyzer) into the result. */
  useRea?: boolean;
}

function ok(payload: unknown): ToolResult {
  return { content: [{ type: "text", text: typeof payload === "string" ? payload : JSON.stringify(payload, null, 2) }] };
}

function parseStateInput(input: unknown): ArchState {
  const parsed = safeParseState(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new McpToolError(
      "invalid_input",
      `Invalid architecture state: ${issue ? `${issue.path.join(".") || "root"}: ${issue.message}` : "schema error"}`,
    );
  }
  return parsed.data;
}

async function buildFromInput(input: GenerateInput | PreviewInput, context?: ToolContext) {
  const locale = (input.locale ?? context?.locale ?? "en") as Locale;
  if (input.state !== undefined) {
    const state = parseStateInput(input.state);
    return { state, ...(await buildPackage(state, { locale })) };
  }
  const idea = typeof input.idea === "string" ? input.idea.trim() : "";
  if (idea.length < 3) {
    throw new McpToolError("invalid_input", "Provide either a non-empty `idea` or an ArchState `state`.");
  }
  const result = await runPipeline(idea, {
    demo: input.demo ?? !input.apiKey,
    apiKey: input.apiKey,
    baseUrl: input.baseUrl,
    model: input.model,
    locale,
    taskOptions: { locale },
    webSearch: input.webSearch === true,
  });
  return { ...result, state: result.state };
}

function summaryOf(state: ArchState, packets: Array<{ id: string; title: string; parallelGroup: string }>) {
  return {
    components: state.nodes.length,
    edges: state.edges.length,
    entities: state.entities.length,
    decisions: state.decisions.length,
    tasks: packets.length,
    waves: new Set(packets.map((packet) => packet.parallelGroup)).size,
  };
}

/**
 * `architect_generate` — builds and verifies a complete agent package, writes
 * the ZIP to disk and returns the same summary the CLI prints.
 */
export async function architectGenerate(rawInput: unknown, context?: ToolContext): Promise<ToolResult> {
  try {
    const input = parseStrict(generateInputSchema, rawInput) as GenerateInput;
    if (context?.storage && !context.userId?.trim()) {
      throw new McpToolError("invalid_input", "Hosted storage needs an authenticated tenant.");
    }
    const built = await runExpensive(() =>
      withTimeout(buildFromInput(input, context), LIMITS.generateTimeoutMs, "architect_generate"),
    );
    if (built.zip.sizeBytes > LIMITS.outputBytes) {
      throw new McpToolError("too_large", `The package exceeds the ${LIMITS.outputBytes} byte limit.`);
    }
    // Remote mode has no working directory a client could reach, so the streamed
    // ZIP goes to object storage and the caller gets a presigned URL instead.
    const stored = context?.storage
      ? await withTimeout(
          storePackage(context.storage, {
            userId: context.userId,
            sha256: built.zip.sha256,
            bytes: built.zip.sizeBytes,
            body: built.zip.stream(),
            expiresInSeconds: context.presignSeconds,
          }),
          LIMITS.generateTimeoutMs,
          "architect_generate upload",
        )
      : undefined;
    // With storage there is no file to write, so `outputPath` is not required.
    const outputPath = stored ? undefined : resolveOutputPath(input.outputPath);
    if (outputPath) {
      mkdirSync(dirname(outputPath), { recursive: true });
      try {
        await pipeline(built.zip.stream(), createWriteStream(outputPath));
      } catch (error) {
        // An aborted write must not leave half a ZIP behind: callers would
        // read it as a package.
        rmSync(outputPath, { force: true });
        throw error;
      }
    }
    return ok({
      ...(stored
        ? {
            package: {
              sha256: stored.sha256,
              bytes: stored.bytes,
              downloadUrl: stored.downloadUrl,
              expiresAt: stored.expiresAt,
              deduped: stored.deduped,
            },
          }
        : { outputPath }),
      sizeBytes: built.zip.sizeBytes,
      locale: (input.locale ?? context?.locale ?? "en") as Locale,
      validation: built.validation,
      summary: summaryOf(built.state, built.packets),
      tasks: built.packets.map((packet) => ({
        id: packet.id,
        title: packet.title,
        wave: packet.parallelGroup,
        dependsOn: packet.dependsOn,
      })),
      artifacts: Object.keys(built.files).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
    });
  } catch (error) {
    return safeFailure(error);
  }
}

/** `architect_preview` — the same payload as the Studio preview, without writing a ZIP. */
export async function architectPreview(rawInput: unknown, context?: ToolContext): Promise<ToolResult> {
  try {
    const input = parseStrict(previewInputSchema, rawInput) as PreviewInput;
    const built = await withTimeout(
      buildFromInput(input, context),
      LIMITS.previewTimeoutMs,
      "architect_preview",
    );
    return ok({
      state: built.state,
      diagram: generateMermaid(built.state),
      summary: summaryOf(built.state, built.packets),
      tasks: built.packets.map((packet) => ({
        id: packet.id,
        title: packet.title,
        wave: packet.parallelGroup,
        dependsOn: packet.dependsOn,
        files: packet.files,
        tokens: packet.tokenCount,
      })),
      metrics: built.metrics,
      validation: {
        ok: built.validation.ok,
        passRate: built.validation.passRate,
        checksRun: built.validation.checksRun,
        issues: built.validation.issues,
      },
      artifacts: Object.keys(built.files).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
      ...(input.includeFiles ? { files: built.files } : {}),
    });
  } catch (error) {
    return safeFailure(error);
  }
}

/** `architect_validate` — deterministic validation for explicit files or a state. */
export async function architectValidate(rawInput: unknown, context?: ToolContext): Promise<ToolResult> {
  try {
    const input = parseStrict(validateInputSchema, rawInput) as ValidateInput;
    if (input.files && typeof input.files === "object") {
      const report = validateArtifacts(input.files, { requireTaskFiles: true });
      return ok({ validation: report });
    }
    if (input.state !== undefined) {
      const state = parseStateInput(input.state);
      const built = await withTimeout(
        buildPackage(state, { locale: (input.locale ?? context?.locale ?? "en") as Locale }),
        LIMITS.previewTimeoutMs,
        "architect_validate",
      );
      return ok({ validation: built.validation, metrics: built.metrics, artifacts: Object.keys(built.files).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)) });
    }
    throw new McpToolError("invalid_input", "Provide `files` (a path → content map) or a `state`.");
  } catch (error) {
    return safeFailure(error);
  }
}

/** `architect_reverse_engineer` — derives an ArchState from an existing repository. */
export async function architectReverseEngineer(rawInput: unknown): Promise<ToolResult> {
  try {
    const input = parseStrict(reverseInputSchema, rawInput) as ReverseEngineerInput;
    const target = resolveReversePath(input.path);
    const options = { maxFiles: input.maxFiles, maxDepth: input.maxDepth };
    const result = await runExpensive(() =>
      withTimeout(
        Promise.resolve(input.useRea === true ? repoToStateWithRea(target, options) : repoToState(target, options)),
        LIMITS.reverseTimeoutMs,
        "architect_reverse_engineer",
      ),
    );
    return ok({
      summary: summarizeReverse(result),
      scannedFiles: result.scannedFiles,
      state: result.state,
      findings: result.findings,
      warnings: result.warnings,
      ...(result.rea
        ? {
            rea: {
              engine: result.rea.engine,
              detection: result.rea.detection,
              scannedArtifacts: result.rea.scannedArtifacts,
              findings: result.rea.findings,
            },
          }
        : {}),
    });
  } catch (error) {
    return safeFailure(error);
  }
}

export const TOOL_SUMMARIES = {
  architect_generate: "Build and verify an agent package from an idea, then write the ZIP.",
  architect_preview: "Preview architecture, tasks, metrics and validation without writing a ZIP.",
  architect_validate: "Run deterministic artifact validation on files or an architecture state.",
  architect_reverse_engineer:
    "Derive an ArchState from an existing repository on disk, optionally bridging morluto/rea artifact analysis.",
};
