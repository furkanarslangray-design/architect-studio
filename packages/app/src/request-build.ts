import {
  PACKAGE_MANAGERS,
  TEST_RUNNERS,
  TOKENIZER_ID,
  safeParseStateReport,
  type ArchState,
  type Locale,
  type PackageManager,
  type TaskBuildOptions,
  type TestRunner,
} from "@architect-studio/core";
import { buildPackage, type PackageResult } from "@architect-studio/packager";
import { generateMermaid } from "@architect-studio/generators";
import type { ReverseOptions } from "@architect-studio/reverse";
import { isSandboxType, type SandboxType } from "@architect-studio/sandbox/types";

import { HttpError } from "./http";
import { runPipeline, type PipelineOptions } from "./pipeline";
import { readModelBaseUrl, researchOf, withStateWarnings } from "./routes/shared";
import { isSearchProvider, type WebSearchResult } from "./web-search";

export type BuiltPackage = PackageResult & {
  state: ArchState;
  /** Migration notes for a `state` body (e.g. a versionless legacy file). */
  stateWarnings?: string[];
  research?: WebSearchResult;
  searchNote?: string;
};

export async function buildFromBody(
  body: Record<string, unknown>,
  taskOptions: TaskBuildOptions,
): Promise<BuiltPackage> {
  if (body.state !== undefined) {
    const parsed = safeParseStateReport(body.state);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const detail = issue ? `${issue.path.join(".") || "root"}: ${issue.message}` : "schema error";
      throw new HttpError(400, { key: "error.invalidState", vars: { detail }, code: "invalid_state" });
    }
    const result = await buildPackage(parsed.data, { taskOptions, locale: taskOptions.locale });
    return { state: parsed.data, ...result, ...withStateWarnings(parsed.warnings) };
  }

  const idea = typeof body.idea === "string" ? body.idea.trim() : "";
  if (idea.length < 3) {
    throw new HttpError(400, { key: "error.invalidIdea", code: "invalid_idea" });
  }

  const options: PipelineOptions = {
    demo: body.demo === true,
    apiKey: typeof body.apiKey === "string" && body.apiKey.length > 0 ? body.apiKey : undefined,
    baseUrl: typeof body.baseUrl === "string" && body.baseUrl.length > 0 ? body.baseUrl : undefined,
    model: typeof body.model === "string" && body.model.length > 0 ? body.model : undefined,
    taskOptions,
    locale: taskOptions.locale,
    webSearch: body.webSearch === true,
    searchProvider: isSearchProvider(body.searchProvider) ? body.searchProvider : undefined,
    searchApiKey:
      typeof body.searchApiKey === "string" && body.searchApiKey.length > 0 ? body.searchApiKey : undefined,
  };
  return runPipeline(idea, options);
}

export async function describeSandbox(requested: unknown) {
  if (requested === undefined) return undefined;
  const type: SandboxType = isSandboxType(requested) ? requested : "auto";
  const { resolveSandbox } = await import("@architect-studio/sandbox");
  const resolved = await resolveSandbox(type, { fallback: true });
  return {
    requested: type,
    resolved: resolved.id,
    fallback: resolved.fallback,
    drivers: resolved.details.map((item) => ({
      id: item.id,
      available: item.available,
      isolation: item.isolation,
      version: item.version,
    })),
  };
}

export function reverseOptionsFrom(
  body: Record<string, unknown>,
  timeoutMs: number,
  cacheDir: string | undefined,
): ReverseOptions {
  const baseUrl = readModelBaseUrl(body);
  return {
    maxFiles: typeof body.maxFiles === "number" ? body.maxFiles : undefined,
    maxDepth: typeof body.maxDepth === "number" ? body.maxDepth : undefined,
    ...(timeoutMs > 0 ? { rea: { timeoutMs } } : {}),
    ...(typeof body.apiKey === "string" && body.apiKey.length > 0
      ? {
          model: {
            apiKey: body.apiKey,
            baseUrl,
            model: typeof body.model === "string" && body.model.length > 0 ? body.model : undefined,
          },
        }
      : {}),
    ...(body.cache === false
      ? { cache: { enabled: false } }
      : cacheDir
        ? { cache: { dir: cacheDir } }
        : {}),
  };
}

export function previewPayload(result: BuiltPackage, locale: Locale) {
  return {
    locale,
    ...researchOf(result),
    ...withStateWarnings(result.stateWarnings),
    state: result.state,
    diagram: generateMermaid(result.state),
    files: result.files,
    summary: {
      nodes: result.state.nodes.length,
      edges: result.state.edges.length,
      entities: result.state.entities.length,
      decisions: result.state.decisions.length,
      tasks: result.packets.length,
      waves: new Set(result.packets.map((packet) => packet.parallelGroup)).size,
      tokenizer: TOKENIZER_ID,
    },
    tasks: result.packets.map((packet) => ({
      id: packet.id,
      title: packet.title,
      dependsOn: packet.dependsOn,
      wave: packet.parallelGroup,
      files: packet.files,
      tokens: packet.tokenCount,
      entities: packet.entities,
    })),
    metrics: result.metrics,
    validation: {
      ok: result.validation.ok,
      passRate: result.validation.passRate,
      unresolvedRefs: result.validation.unresolvedRefs,
      deterministicCoverage: result.validation.deterministicCoverage,
      checksRun: result.validation.checksRun,
      issues: result.validation.issues,
    },
    artifacts: Object.keys(result.files).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
  };
}

export function readTaskOptions(body: Record<string, unknown>): TaskBuildOptions {
  readModelBaseUrl(body);
  const packageManager = body.packageManager;
  const testRunner = body.testRunner;
  if (packageManager !== undefined && !PACKAGE_MANAGERS.includes(packageManager as PackageManager)) {
    throw new HttpError(400, {
      key: "error.invalidPackageManager",
      vars: { values: PACKAGE_MANAGERS.join(", ") },
      code: "invalid_package_manager",
    });
  }
  if (testRunner !== undefined && !TEST_RUNNERS.includes(testRunner as TestRunner)) {
    throw new HttpError(400, {
      key: "error.invalidTestRunner",
      vars: { values: TEST_RUNNERS.join(", ") },
      code: "invalid_test_runner",
    });
  }
  return {
    packageManager: packageManager as PackageManager | undefined,
    testRunner: testRunner as TestRunner | undefined,
  };
}

export { isSandboxType, type SandboxType };
