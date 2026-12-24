import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { buildOpenApiDocument, API_ROUTES, renderApiDocsPage } from "../src/api-docs";
import { ENDPOINTS } from "../src/contract";
import { APP_VERSION, createServer } from "../src/server";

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

describe("API docs", () => {
  it("covers every contract endpoint", () => {
    for (const endpoint of ENDPOINTS) {
      const found = API_ROUTES.some((route) => route.method === endpoint.method && route.path === endpoint.path);
      expect(found, `${endpoint.method} ${endpoint.path}`).toBe(true);
    }
  });

  it("ships an OpenAPI document that matches the committed YAML for this version", () => {
    const committed = parse(readFileSync(join(process.cwd(), "docs/reference/openapi.yaml"), "utf8"));
    expect(committed).toEqual(buildOpenApiDocument(APP_VERSION));
    const doc = buildOpenApiDocument(APP_VERSION);
    const paths = doc.paths as Record<string, Record<string, unknown>>;
    expect(Object.keys(paths).length).toBeGreaterThan(0);
    for (const route of API_ROUTES) {
      expect(paths[route.path]?.[route.method.toLowerCase()], `${route.method} ${route.path}`).toBeTruthy();
    }
  });

  it("renders the /api/docs page with every route", async () => {
    const response = await fetch(`${baseUrl}/api/docs`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    const html = await response.text();
    for (const route of API_ROUTES) {
      expect(html).toContain(route.path);
    }
    expect(html).toContain(`Version ${APP_VERSION}`);
    expect(renderApiDocsPage(APP_VERSION)).toContain("OpenAPI 3.1 YAML");
  });
});
