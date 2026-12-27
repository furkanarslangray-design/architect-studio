import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { CANVAS_PAGE } from "../src/canvas-page";
import { MANIFEST_WEBMANIFEST, ROBOTS_TXT, SITE_ICON_SVG, SITEMAP_XML } from "../src/site-assets";
import { createServer } from "../src/server";

/**
 * Public site assets and page head tags: icon, manifest, robots and sitemap
 * must be served without an account, and every page must point at them.
 */
let server: Server;
let baseUrl = "";

beforeAll(async () => {
  server = createServer({ rateLimitPerMinute: 0 });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

describe("public site assets", () => {
  it("serves the icon at /favicon.ico as a real SVG mark in brand colours", async () => {
    const response = await fetch(`${baseUrl}/favicon.ico`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/svg+xml; charset=utf-8");
    expect(response.headers.get("cache-control")).toContain("public");
    const body = await response.text();
    expect(body).toBe(SITE_ICON_SVG);
    expect(body).toContain("<svg");
    expect(body).toContain("#5EEAD4");
    expect(body).toContain("#06120F");
  });

  it("serves a web app manifest with name, colours and an icon", async () => {
    const response = await fetch(`${baseUrl}/manifest.webmanifest`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/manifest+json");
    const raw = await response.text();
    const manifest = JSON.parse(raw) as {
      name: string;
      short_name: string;
      start_url: string;
      scope: string;
      display: string;
      theme_color: string;
      background_color: string;
      icons: { src: string; sizes: string; type: string }[];
    };
    expect(manifest.name).toBe("Architect Studio");
    expect(manifest.short_name).toBe("Architect");
    expect(manifest.start_url).toBe("/giris");
    expect(manifest.scope).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.theme_color).toBe("#06120F");
    expect(manifest.background_color).toBe("#06120F");
    expect(manifest.icons.length).toBeGreaterThan(0);
    expect(manifest.icons[0].type).toBe("image/svg+xml");
    expect(manifest.icons[0].src).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(raw).toBe(MANIFEST_WEBMANIFEST);
  });

  it("serves robots.txt with a sitemap line and keeps private areas out", async () => {
    const response = await fetch(`${baseUrl}/robots.txt`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/plain");
    const body = await response.text();
    expect(body).toBe(ROBOTS_TXT);
    expect(body).toContain("User-agent: *");
    expect(body).toContain("Sitemap: https://architect-studio.onrender.com/sitemap.xml");
    for (const path of ["/workspace", "/canvas", "/hesap/", "/api/", "/mcp"]) {
      expect(body).toContain(`Disallow: ${path}`);
    }
    expect(body).not.toContain("Allow: /\n");
  });

  it("serves sitemap.xml with the public pages only", async () => {
    const response = await fetch(`${baseUrl}/sitemap.xml`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/xml");
    const body = await response.text();
    expect(body).toBe(SITEMAP_XML);
    expect(body).toContain("<urlset");
    expect(body).toContain("https://architect-studio.onrender.com/giris");
    expect(body).toContain("https://architect-studio.onrender.com/api/docs");
    expect(body).not.toContain("/workspace");
    expect(body).not.toContain("/hesap/");
    expect(body).not.toContain("<loc>https://architect-studio.onrender.com/</loc>");
  });

  it("keeps security headers on the static answers", async () => {
    for (const path of ["/favicon.ico", "/manifest.webmanifest", "/robots.txt", "/sitemap.xml"]) {
      const response = await fetch(`${baseUrl}${path}`);
      expect(response.headers.get("x-content-type-options"), path).toBe("nosniff");
      expect(response.headers.get("referrer-policy"), path).toBe("no-referrer");
      expect(response.headers.get("x-frame-options"), path).toBe("DENY");
      expect(response.headers.get("permissions-policy"), path).toContain("camera=()");
      expect(response.headers.get("content-security-policy"), path).toContain("default-src 'none'");
      expect(response.headers.get("x-request-id"), path).toBeTruthy();
    }
  });
});

describe("page head tags", () => {
  it("links the icon, manifest and theme colour on every page", async () => {
    for (const path of ["/giris", "/api/docs", "/canvas"]) {
      const response = await fetch(`${baseUrl}${path}`);
      expect(response.status, path).toBe(200);
      const html = await response.text();
      expect(html, path).toContain('<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,');
      expect(html, path).toContain('<link rel="manifest" href="/manifest.webmanifest">');
      expect(html, path).toContain('<meta name="theme-color" content="#06120F">');
      const csp = response.headers.get("content-security-policy") ?? "";
      expect(csp, path).toContain("manifest-src 'self'");
    }
  });

  it("does not opt in to cross-document view transitions", () => {
    expect(CANVAS_PAGE).not.toContain("@view-transition");
  });
});
