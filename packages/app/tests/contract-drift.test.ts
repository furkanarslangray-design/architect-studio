import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ENDPOINTS } from "../src/contract";
import { createServer } from "../src/server";

/**
 * `contract.ts` is the single source of truth for the HTTP surface, but the
 * router in `server.ts` is a hand-written `if` chain. This test is the seam:
 * every endpoint named in the contract must still be served, and every literal
 * route path in the router must be either in the contract or a documented
 * exception below. Both directions run against `127.0.0.1` only, with no
 * external request.
 */

/**
 * Routes the server deliberately serves outside `ENDPOINTS`, with the reason.
 * Anything not in `ENDPOINTS` and not listed here fails the router→contract
 * check, so a new public route cannot be added without documenting it.
 */
const EXEMPT: ReadonlyArray<{ path: string; reason: string }> = [
  { path: "/", reason: "Browser entry: 302 to /giris, not an API endpoint; the route list lives in contract.ts." },
  {
    path: "/.well-known",
    reason: "OAuth discovery prefix (RFC 9728 / RFC 8414); served by the SDK auth router, not the tool API.",
  },
  {
    path: "/.well-known/oauth-protected-resource",
    reason: "Protected Resource Metadata document; discovered by MCP clients before they hold a token.",
  },
  {
    path: "/.well-known/oauth-authorization-server",
    reason: "Authorization Server Metadata document; same discovery flow.",
  },
  { path: "/register", reason: "OAuth 2.1 Dynamic Client Registration; protocol surface, no tool schema." },
  { path: "/authorize", reason: "OAuth 2.1 authorization request; redirects to GitHub." },
  { path: "/oauth/callback", reason: "GitHub OAuth callback; identity plumbing, not part of the API contract." },
  { path: "/token", reason: "OAuth 2.1 token endpoint (PKCE code exchange and refresh)." },
  { path: "/revoke", reason: "OAuth 2.1 token revocation." },
  {
    path: "/api/settings",
    reason: "Settings route family prefix for profile and sessions; the concrete routes are in ENDPOINTS.",
  },
  {
    path: "/canvas",
    reason: "The architecture canvas page (FRONTEND.md §3): HTML, not an API endpoint; it calls the API itself.",
  },
  {
    path: "/workspace",
    reason: "Workspace list page (FRONTEND.md §6.2): HTML, not an API endpoint; it calls the API itself.",
  },
  {
    path: "/giris",
    reason: "Sign-in and registration page (FRONTEND.md §6.1): HTML, not an API endpoint.",
  },
  {
    path: "/hesap/plan",
    reason: "Plan and quota page (FRONTEND.md §6.7): HTML, not an API endpoint.",
  },
  {
    path: "/hesap/ayarlar",
    reason: "Settings page (FRONTEND.md §6.8): HTML, not an API endpoint.",
  },
  {
    path: "/favicon.ico",
    reason: "Public site icon (site-assets.ts): browser asset, not an API endpoint.",
  },
  {
    path: "/manifest.webmanifest",
    reason: "Public web app manifest (site-assets.ts): browser asset, not an API endpoint.",
  },
  {
    path: "/robots.txt",
    reason: "Crawler policy (site-assets.ts): public text file, not an API endpoint.",
  },
  {
    path: "/sitemap.xml",
    reason: "Public pages sitemap (site-assets.ts): public XML file, not an API endpoint.",
  },
  {
    path: "/api/webhooks/polar",
    reason: "Polar webhook: authenticated by signature instead of a bearer token, and it is inbound-only.",
  },
];

const contractPaths: Set<string> = new Set(ENDPOINTS.map((endpoint) => endpoint.path));
const exemptPaths: Set<string> = new Set(EXEMPT.map((entry) => normalize(entry.path)));

/** `/api/foo/` and `/api/foo` name the same route prefix. */
function normalize(path: string): string {
  const trimmed = path.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
}

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  server = createServer({ rateLimitPerMinute: 0 });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

describe("contract ↔ router drift", () => {
  it("serves every endpoint the contract names, never 404 or 405", async () => {
    expect(ENDPOINTS.length).toBeGreaterThan(0);

    for (const endpoint of ENDPOINTS) {
      const response = await fetch(`${baseUrl}${endpoint.path}`, {
        method: endpoint.method,
        ...(endpoint.method === "POST"
          ? { headers: { "content-type": "application/json" }, body: "{}" }
          : {}),
      });
      // Drain so the server can reuse the connection; the body is irrelevant:
      // 400/401/422 all mean "the route is there", which is the whole point.
      await response.arrayBuffer();
      expect([404, 405], `${endpoint.method} ${endpoint.path} answered ${response.status}`).not.toContain(
        response.status,
      );
    }
  }, 60_000);

  it("has a contract entry or a documented exemption for every literal route in server.ts", () => {
    const source = readFileSync(join(process.cwd(), "packages/app/src/server.ts"), "utf8");
    const literals = new Set<string>();
    for (const match of source.matchAll(/"(\/[^"\s]*)"/g)) {
      literals.add(normalize(match[1]));
    }

    const uncovered = [...literals]
      .filter((path) => !contractPaths.has(path) && !exemptPaths.has(path))
      .sort();
    expect(uncovered).toEqual([]);
  });

  it("keeps the exemption list free of entries the contract already covers", () => {
    // An exemption that duplicates a contract entry would silently widen the
    // surface the next time someone deletes that endpoint from the contract.
    const shadowed = [...exemptPaths].filter((path) => contractPaths.has(path));
    expect(shadowed).toEqual([]);
  });
});
