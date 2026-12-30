import { TOKENIZER_ID, normalizeLocale, safeParseStateReport } from "@architect-studio/core";
import { isSandboxType, type SandboxType } from "@architect-studio/sandbox/types";

import { architectChat } from "../chat";
import { HttpError, clientKey, readJsonBody, sendJson } from "../http";
import { buildFromBody, describeSandbox, previewPayload, readTaskOptions } from "../request-build";
import { routeMatches, withStateWarnings } from "./shared";
import type { RouteScope } from "./types";

/** Sandbox verification, architecture chat, preview and ZIP generation. */
export async function handleGenerateRoutes(scope: RouteScope): Promise<boolean> {
  const { request, response, pathname, runtime: rt } = scope;
  const { enforceRate, expensiveRateLimit } = rt;
  const { allowTool, noteUsage, tenant } = scope;
  let locale = scope.locale;
  const setLocale = (value: typeof locale) => {
    locale = value;
    scope.locale = value;
  };

  if (request.method === "POST" && routeMatches(pathname, "/api/sandbox")) {
    await enforceRate(clientKey(request), expensiveRateLimit);
    const body = await readJsonBody(request);
    if (!(await allowTool("architect_sandbox"))) return true;
    setLocale(normalizeLocale(typeof body.locale === "string" ? body.locale : request.headers["accept-language"], locale));
    const taskOptions = readTaskOptions(body);
    const result = await buildFromBody(body, { ...taskOptions, locale });
    const envSandbox = process.env.SANDBOX?.trim();
    const defaultSandbox: SandboxType = envSandbox && isSandboxType(envSandbox) ? envSandbox : "auto";
    const requested: SandboxType =
      body.sandbox === undefined ? defaultSandbox : isSandboxType(body.sandbox) ? body.sandbox : "auto";
    if (body.sandbox !== undefined && !isSandboxType(body.sandbox)) {
      throw new HttpError(400, {
        key: "error.sandboxUnavailable",
        vars: { detail: `Unsupported sandbox: ${String(body.sandbox)}` },
        code: "invalid_sandbox",
      });
    }
    try {
      const { verifyPackage } = await import("@architect-studio/sandbox");
      const run = await verifyPackage(result.files, {
        sandbox: requested,
        fallback: body.fallback !== false,
      });
      sendJson(response, 200, { ...run, ...withStateWarnings(result.stateWarnings), validation: result.validation });
      noteUsage("architect_sandbox", { sandbox: requested });
    } catch (error) {
      const { SandboxUnavailableError } = await import("@architect-studio/sandbox");
      if (error instanceof SandboxUnavailableError) throw error;
      // A killed or timed-out run still spent a slot; record it so a
      // hostile job cannot retry for free.
      noteUsage("architect_sandbox", { sandbox: requested, failed: true });
      throw new HttpError(400, {
        key: "error.sandboxFailed",
        vars: { detail: error instanceof Error ? error.message : "unknown error" },
        code: "sandbox_failed",
      });
    }
    return true;
  }

  if (request.method === "POST" && request.url === "/api/chat") {
    await enforceRate(clientKey(request), expensiveRateLimit);
    // Chat is model-backed like generate: one counter for both surfaces.
    if (!(await allowTool("architect_chat"))) return true;
    const body = await readJsonBody(request);
    setLocale(
      normalizeLocale(
        typeof body.locale === "string" ? body.locale : request.headers["accept-language"],
        locale,
      ),
    );
    const parsed = safeParseStateReport(body.state);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const detail = issue ? `${issue.path.join(".") || "root"}: ${issue.message}` : "schema error";
      throw new HttpError(400, { key: "error.invalidState", vars: { detail }, code: "invalid_state" });
    }
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (message.length === 0) {
      throw new HttpError(400, { key: "error.emptyMessage", code: "empty_message" });
    }
    const taskOptions = readTaskOptions(body);
    const chat = await architectChat(parsed.data, message, {
      locale,
      demo: body.demo === true,
      apiKey: typeof body.apiKey === "string" && body.apiKey.length > 0 ? body.apiKey : undefined,
      baseUrl: typeof body.baseUrl === "string" && body.baseUrl.length > 0 ? body.baseUrl : undefined,
      model: typeof body.model === "string" && body.model.length > 0 ? body.model : undefined,
    });
    const built = await buildFromBody({ state: chat.state }, { ...taskOptions, locale });
    noteUsage("architect_chat", { source: chat.source, intent: chat.intent });
    sendJson(response, 200, {
      ...previewPayload(built, locale),
      ...withStateWarnings(parsed.warnings),
      chat: {
        reply: chat.reply,
        changes: chat.changes,
        source: chat.source,
        intent: chat.intent,
        notes: chat.notes,
      },
    });
    return true;
  }

  if (request.method === "POST" && (request.url === "/api/generate" || request.url === "/api/preview")) {
    await enforceRate(clientKey(request), expensiveRateLimit);
    const body = await readJsonBody(request);
    // Preview is cheap and unlimited; generate is the metered one.
    if (!(await allowTool(request.url === "/api/preview" ? "architect_preview" : "architect_generate"))) {
      return true;
    }
    setLocale(
      normalizeLocale(
        typeof body.locale === "string" ? body.locale : request.headers["accept-language"],
        locale,
      ),
    );
    const taskOptions = readTaskOptions(body);
    const result = await buildFromBody(body, { ...taskOptions, locale });

    if (request.url === "/api/preview") {
      const sandbox = await describeSandbox(body.sandbox);
      sendJson(response, 200, {
        ...previewPayload(result, locale),
        ...(sandbox ? { sandbox } : {}),
      });
      return true;
    }

    if (typeof body.projectId === "string") {
      const projects = await tenant();
      await projects.addPackage({
        projectId: body.projectId,
        revisionId: typeof body.revisionId === "string" ? body.revisionId : undefined,
        sha256: result.zip.sha256,
        bytes: result.zip.sizeBytes,
      });
    }

    const passed = result.metrics.filter((metric) => metric.pass).length;
    const taskCount = Object.keys(result.files).filter((path) => path.startsWith("tasks/")).length;
    response.writeHead(200, {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="agent-package.zip"',
      "Content-Length": String(result.zip.sizeBytes),
      "Cache-Control": "no-store",
      "X-Metrics-Passed": `${passed}/${result.metrics.length}`,
      "X-Package-SHA256": result.zip.sha256,
      "X-Task-Count": String(taskCount),
      "X-Validation": result.validation.ok ? "ok" : "failed",
      "X-Entities": String(result.state.entities.length),
      "X-State-Warnings": String(result.stateWarnings?.length ?? 0),
      "X-Tokenizer": TOKENIZER_ID,
      "X-Locale": locale,
    });
    const archive = result.zip.stream();
    archive.on("error", (error) => response.destroy(error));
    archive.pipe(response);
    noteUsage("architect_generate", { sha256: result.zip.sha256, bytes: result.zip.sizeBytes });
    return true;
  }

  return false;
}
