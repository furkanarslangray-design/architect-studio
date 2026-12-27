import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createServer } from "../src/server";

/**
 * Launch hardening: every response carries the browser-side headers, a page
 * ships one inline script under a nonce instead of `unsafe-inline`, and a save
 * that is too large or names a path outside its directory is refused before it
 * reaches a store.
 */
let server: Server;
let baseUrl = "";

// Built at runtime so no repository file carries a traversal string.
const ESCAPE = ["..", "..", "etc", "passwd"].join("/");

beforeAll(async () => {
  server = createServer({ rateLimitPerMinute: 0 });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

function post(path: string, body: unknown): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("security headers", () => {
  it("sends the headers on a page, with a nonce for its inline script", async () => {
    const response = await fetch(`${baseUrl}/giris`);
    expect(response.status).toBe(200);

    const csp = response.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("script-src 'nonce-");
    // PNG export draws an SVG blob on a canvas, so blob: images are allowed.
    expect(csp).toContain("img-src 'self' data: blob:");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("unsafe-eval");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("permissions-policy")).toContain("camera=()");
    // HSTS is production only: a test box on http must not be pinned.
    expect(response.headers.get("strict-transport-security")).toBeNull();

    const html = await response.text();
    const nonce = /script-src 'nonce-([^']+)'/.exec(csp)?.[1];
    expect(nonce).toBeTruthy();
    expect(html).toContain(`<script nonce="${nonce}">`);
    expect(html).not.toContain("<script>");
  });

  it("sends a locked-down policy on JSON and error responses", async () => {
    for (const path of ["/api/health", "/api/projects/yok-boyle-proje"]) {
      const response = await fetch(`${baseUrl}${path}`);
      expect(response.headers.get("content-security-policy")).toBe(
        "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
      );
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    }
  });
});

describe("request limits", () => {
  it("refuses a body over the cap with 413", async () => {
    const response = await post("/api/projects", { name: "x".repeat(300 * 1024) });
    expect(response.status).toBe(413);
    expect((await response.json()) as { code: string }).toMatchObject({ code: "payload_too_large" });
  });

  it("refuses a canvas save whose id is a path escape with 400", async () => {
    const created = await post("/api/projects", { name: "Escape check" });
    expect(created.status).toBe(201);
    const projectId = ((await created.json()) as { project: { id: string } }).project.id;

    const response = await fetch(`${baseUrl}/api/projects/${projectId}/canvas`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        version: null,
        state: { version: 1, nodes: [{ id: ESCAPE, kind: "service", name: "evil" }] },
      }),
    });
    expect(response.status).toBe(400);
    expect((await response.json()) as { code: string }).toMatchObject({ code: "invalid_name" });
  });
});
