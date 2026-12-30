import { localeNames, TOKENIZER_ID } from "@architect-studio/core";

import { renderApiDocsPage } from "../api-docs";
import { sendHtml, sendJson } from "../http";
import { detectRea } from "@architect-studio/reverse";
import type { RouteScope } from "./types";

/** Health/version probes, the generated API docs page and runtime probes. */
export async function handleDocsRoutes(scope: RouteScope, appVersion: string): Promise<boolean> {
  const { request, response, pathname } = scope;

  if (request.method === "GET" && request.url === "/api/health") {
    sendJson(response, 200, { ok: true, version: appVersion });
    return true;
  }

  if (request.method === "GET" && request.url === "/api/version") {
    sendJson(response, 200, {
      name: "architect-studio",
      version: appVersion,
      tokenizer: TOKENIZER_ID,
      locales: localeNames(),
    });
    return true;
  }

  if (request.method === "GET" && request.url === "/api/docs") {
    sendHtml(response, 200, renderApiDocsPage(appVersion));
    return true;
  }

  if (request.method === "GET" && request.url === "/api/sandboxes") {
    // Driver probing spawns child processes; load it only when asked for.
    const { detectSandboxes } = await import("@architect-studio/sandbox");
    const sandboxes = await detectSandboxes();
    sendJson(response, 200, { sandboxes });
    return true;
  }

  if (request.method === "GET" && request.url === "/api/rea") {
    const detection = await detectRea(true);
    sendJson(response, 200, { detection });
    return true;
  }

  // Keep pathname referenced so this module owns the same URL parsing contract.
  void pathname;
  return false;
}
