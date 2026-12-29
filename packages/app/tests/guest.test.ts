import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import { JSDOM } from "jsdom";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createMemoryAuthStore } from "../src/auth-store";
import { renderCanvasPage } from "../src/canvas-page";
import { createGuestService, GUEST_COOKIE } from "../src/guest";
import { createServer } from "../src/server";

const ISSUER = "http://127.0.0.1:4010";

describe("guest session service", () => {
  it("issues a signed cookie that resolves back to the same guest", () => {
    const guests = createGuestService({ secret: "unit-secret", now: () => new Date("2026-12-25T12:00:00Z") });
    const issued = guests.issue();
    expect(issued.cookie).toContain(`${GUEST_COOKIE}=`);
    expect(issued.cookie).toContain("HttpOnly");
    expect(issued.cookie).toContain("SameSite=Lax");
    const header = issued.cookie.split(";")[0] ?? "";
    const resolved = guests.resolve({ headers: { cookie: header } });
    expect(resolved?.guestId).toBe(issued.guestId);
  });

  it("rejects a tampered or expired guest cookie", () => {
    let clock = new Date("2026-12-25T12:00:00Z").getTime();
    const guests = createGuestService({ secret: "unit-secret", ttlMs: 60_000, now: () => new Date(clock) });
    const issued = guests.issue();
    const header = issued.cookie.split(";")[0] ?? "";
    expect(guests.resolve({ headers: { cookie: header.replace(/.$/, "X") } })).toBeUndefined();
    clock += 120_000;
    expect(guests.resolve({ headers: { cookie: header } })).toBeUndefined();
  });
});

describe("hosted guest canvas", () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = createServer({
      rateLimitPerMinute: 0,
      auth: { issuerUrl: ISSUER, store: createMemoryAuthStore(), sessionSecret: "guest-test-secret" },
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  });

  it("opens /canvas for a visitor without an account and sets a guest cookie", async () => {
    const response = await fetch(`${baseUrl}/canvas`, { redirect: "manual" });
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("window.__GUEST__ = true");
    expect(html).toContain('id="guest-bar"');
    expect(html).toContain('id="guest-bar" role="status"');
    const cookie = response.headers.getSetCookie().find((value) => value.startsWith(`${GUEST_COOKIE}=`));
    expect(cookie).toBeTruthy();
    expect(cookie).toContain("HttpOnly");

    // The same browser reuses its guest id instead of minting a new cookie.
    const again = await fetch(`${baseUrl}/canvas`, { headers: { cookie: cookie!.split(";")[0] ?? "" } });
    expect(again.status).toBe(200);
    expect(again.headers.getSetCookie().some((value) => value.startsWith(`${GUEST_COOKIE}=`))).toBe(false);
    expect(await again.text()).toContain("window.__GUEST__ = true");
  });

  it("keeps every project and account write behind authentication for a guest", async () => {
    const opened = await fetch(`${baseUrl}/canvas`);
    const guestCookie = opened.headers.getSetCookie().find((value) => value.startsWith(`${GUEST_COOKIE}=`))!.split(";")[0] ?? "";
    const headers = { cookie: guestCookie, "content-type": "application/json" };
    const projectId = "00000000-0000-4000-8000-0000000000aa";

    for (const [method, path, body] of [
      ["GET", "/api/projects", undefined],
      ["POST", "/api/projects", JSON.stringify({ name: "guest project" })],
      ["GET", "/api/me", undefined],
      ["GET", `/api/projects/${projectId}/canvas`, undefined],
      ["PUT", `/api/projects/${projectId}/canvas`, JSON.stringify({ state: {}, version: null })],
      ["POST", "/api/reverse", JSON.stringify({ path: "." })],
      ["POST", "/api/reverse/jobs", JSON.stringify({ path: "." })],
      ["GET", "/api/reverse/jobs", undefined],
    ] as const) {
      const response = await fetch(`${baseUrl}${path}`, { method, headers, ...(body ? { body } : {}) });
      await response.arrayBuffer();
      expect(response.status, `${method} ${path}`).toBe(401);
    }
  });

  it("leaves the signed-in canvas flow unchanged", async () => {
    const registered = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "guest-flow@example.com", password: "correct horse battery" }),
    });
    expect(registered.status).toBe(201);
    const sessionCookie = registered.headers.getSetCookie()[0]!.split(";")[0] ?? "";
    const account = (await registered.json()) as { csrfToken: string };

    const page = await fetch(`${baseUrl}/canvas`, { headers: { cookie: sessionCookie } });
    expect(page.status).toBe(200);
    const html = await page.text();
    expect(html).toContain("window.__GUEST__ = false");
    expect(page.headers.getSetCookie().some((value) => value.startsWith(`${GUEST_COOKIE}=`))).toBe(false);

    const headers = { cookie: sessionCookie, "content-type": "application/json", "x-csrf-token": account.csrfToken };
    const created = await fetch(`${baseUrl}/api/projects`, {
      method: "POST",
      headers,
      body: JSON.stringify({ name: "Signed-in canvas" }),
    });
    expect(created.status).toBe(201);
    const project = (await created.json()) as { project: { id: string } };
    const saved = await fetch(`${baseUrl}/api/projects/${project.project.id}/canvas`, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        state: {
          version: 1,
          nodes: [{ id: "n1", kind: "service", name: "API", props: { x: 0, y: 0, port: 3000 } }],
          edges: [],
          decisions: [],
          entities: [],
        },
        version: null,
        source: "canvas",
        message: "signed in save",
      }),
    });
    expect(saved.status).toBe(201);
    const savedBody = (await saved.json()) as { revision: { source: string } };
    expect(savedBody.revision.source).toBe("canvas");
  });

  it("issues guest sessions through the public endpoint", async () => {
    const response = await fetch(`${baseUrl}/api/guest/session`, { method: "POST" });
    expect(response.status).toBe(200);
    const body = (await response.json()) as { guest: { active: boolean; expiresAt: string } };
    expect(body.guest.active).toBe(true);
    expect(Date.parse(body.guest.expiresAt)).toBeGreaterThan(Date.now());
    expect(response.headers.getSetCookie().some((value) => value.startsWith(`${GUEST_COOKIE}=`))).toBe(true);
  });

  it("rate-limits the guest session endpoint", async () => {
    const limited = createServer({
      rateLimitPerMinute: 2,
      auth: { issuerUrl: ISSUER, store: createMemoryAuthStore(), sessionSecret: "guest-test-secret" },
    });
    await new Promise<void>((resolve) => limited.listen(0, "127.0.0.1", () => resolve()));
    const url = `http://127.0.0.1:${(limited.address() as AddressInfo).port}/api/guest/session`;
    try {
      expect((await fetch(url, { method: "POST" })).status).toBe(200);
      expect((await fetch(url, { method: "POST" })).status).toBe(200);
      const third = await fetch(url, { method: "POST" });
      await third.arrayBuffer();
      expect(third.status).toBe(429);
      expect(third.headers.get("retry-after")).toBeTruthy();
    } finally {
      await new Promise<void>((resolve, reject) => limited.close((error) => (error ? reject(error) : resolve())));
    }
  });
});

describe("guest canvas page", () => {
  it("stays browser-only: no API call, save off, nodes still editable", async () => {
    const calls: string[] = [];
    const html = renderCanvasPage("tr", { guest: true });
    expect(html).toContain("window.__GUEST__ = true");
    const dom = new JSDOM(html, {
      url: "http://127.0.0.1/canvas",
      runScripts: "dangerously",
      beforeParse(window) {
        (window as unknown as { fetch: unknown }).fetch = (url: string) => {
          calls.push(String(url));
          return Promise.resolve({ ok: false, status: 401, json: () => Promise.resolve({}) });
        };
      },
    });
    const { window } = dom;
    await new Promise((resolve) => setTimeout(resolve, 40));

    expect(calls).toEqual([]);
    const bar = window.document.getElementById("guest-bar") as HTMLElement;
    expect(bar.hidden).toBe(false);
    expect(bar.textContent).toContain("Misafir modundasın");
    const link = bar.querySelector("a");
    expect(link?.getAttribute("href")).toBe("/giris");
    expect(window.document.getElementById("workspace-name")?.textContent).toBe("Misafir çalışması");

    const palette = window.document.querySelectorAll<HTMLButtonElement>(".palette-row");
    palette[0].click();
    palette[1].click();
    expect(window.document.querySelectorAll(".node")).toHaveLength(2);

    const save = window.document.getElementById("save") as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    expect(window.document.getElementById("save-reason")?.textContent).toContain("Misafir modunda");
    expect((window.document.getElementById("preview") as HTMLButtonElement).disabled).toBe(true);
    expect((window.document.getElementById("generate") as HTMLButtonElement).disabled).toBe(true);
    expect((window.document.getElementById("chat-send") as HTMLButtonElement).disabled).toBe(true);
    expect((window.document.getElementById("sync-scan") as HTMLButtonElement).disabled).toBe(true);

    // Keyboard: arrow keys move the focused/selected node and the label stays in sync.
    const node = window.document.querySelector<HTMLElement>(".node")!;
    const before = node.style.left;
    node.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(node.style.left).not.toBe(before);
    expect(node.getAttribute("aria-label")).toContain("Servis 1");

    expect(calls).toEqual([]);
    dom.window.close();
  });
});
