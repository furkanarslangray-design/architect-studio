import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import { JSDOM } from "jsdom";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { CANVAS_PAGE } from "../src/canvas-page";
import { createServer } from "../src/server";

describe("canvas page route", () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = createServer();
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  });

  it("serves the canvas at /canvas and under /workspace", async () => {
    for (const path of ["/canvas", "/workspace", "/workspace/demo-project"]) {
      const response = await fetch(`${baseUrl}${path}`);
      expect(response.status, path).toBe(200);
      expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
      const html = await response.text();
      expect(html).toContain('id="palette"');
      expect(html).toContain('id="canvas"');
      expect(html).toContain('id="inspector"');
    }
  });

  it("keeps the JSON welcome at /", async () => {
    const response = await fetch(`${baseUrl}/`);
    expect(response.status).toBe(200);
    const payload = (await response.json()) as { name: string; mode: string };
    expect(payload.name).toBe("architect-studio");
    expect(payload.mode).toBe("api");
  });

  it("carries the layout, tokens and node kinds from FRONTEND.md", () => {
    for (const token of ["#0B0F14", "#11161D", "#151B23", "#1A222C", "#232B36", "#E6EDF5", "#8A97A8", "#6EA8FE"]) {
      expect(CANVAS_PAGE).toContain(token);
    }
    expect(CANVAS_PAGE).toContain("240px");
    expect(CANVAS_PAGE).toContain("300px");
    expect(CANVAS_PAGE).toContain("56px");
    expect(CANVAS_PAGE).toContain("44px");
    expect(CANVAS_PAGE).toContain("background-size: 40px 40px");
    expect(CANVAS_PAGE).toContain("width: 200px; height: 96px");
    for (const kind of ["service", "database", "queue", "gateway", "worker", "cache"]) {
      expect(CANVAS_PAGE).toContain(`data-kind="${kind}"`);
    }
    // The save button talks to the real route, not a stand-in.
    expect(CANVAS_PAGE).toContain('"/api/projects/" + encodeURIComponent(projectId) + "/revisions"');
  });
});

interface FakeCall {
  method: string;
  url: string;
  body: unknown;
  headers: Record<string, string>;
}

/**
 * Runs the page's own script against a stubbed API. The stub records every call
 * so a test can prove the canvas asks the server for real, and what it sends.
 */
function renderCanvas(overrides: { projectsFails?: boolean } = {}) {
  const calls: FakeCall[] = [];
  const routes: Record<string, () => { status: number; body: unknown }> = {
    "GET /api/projects": () =>
      overrides.projectsFails
        ? { status: 401, body: { error: "Unauthorized", code: "unauthorized" } }
        : {
            status: 200,
            body: {
              projects: [{ id: "p1", name: "Demo", createdAt: "2026-12-14T00:00:00.000Z", revisionCount: 0 }],
              mode: "file",
            },
          },
    "GET /api/projects/p1": () => ({
      status: 200,
      body: { project: { id: "p1", name: "Demo", createdAt: "2026-12-14T00:00:00.000Z", revisionCount: 0 }, revisions: [], packages: 0 },
    }),
    "GET /api/me": () => ({
      status: 200,
      body: { user: { id: "local", plan: "pro" }, trial: { endsAt: null, active: false }, quotas: {} },
    }),
    "POST /api/projects/p1/revisions": () => ({
      status: 201,
      body: { revision: { id: "r1", projectId: "p1", message: "", source: "canvas", createdAt: "2026-12-14T00:00:00.000Z" } },
    }),
  };

  const dom = new JSDOM(CANVAS_PAGE, {
    url: "http://127.0.0.1/canvas",
    runScripts: "dangerously",
    beforeParse(window) {
      (window as unknown as { fetch: unknown }).fetch = (url: string, init?: RequestInit) => {
        const method = (init?.method ?? "GET").toUpperCase();
        const key = `${method} ${url}`;
        calls.push({
          method,
          url: String(url),
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
          headers: (init?.headers ?? {}) as Record<string, string>,
        });
        const handler = routes[key];
        const answer = handler ? handler() : { status: 404, body: { error: "Unknown", code: "not_found" } };
        return Promise.resolve({
          ok: answer.status >= 200 && answer.status < 300,
          status: answer.status,
          json: () => Promise.resolve(answer.body),
        });
      };
      (window as unknown as { localStorage: Storage }).localStorage.clear();
    },
  });

  return { dom, calls };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 20));

function cardFor(window: JSDOM["window"], index: number): HTMLElement {
  const cards = window.document.querySelectorAll<HTMLElement>(".node");
  return cards[index];
}

function clickCard(window: JSDOM["window"], index: number): void {
  const card = cardFor(window, index);
  card.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, clientX: 10, clientY: 10 }));
  window.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true }));
}

describe("canvas behaviour", () => {
  it("adds a 200x96 card from each palette row", async () => {
    const { dom } = renderCanvas();
    const { window } = dom;
    await tick();

    const rows = window.document.querySelectorAll<HTMLButtonElement>(".palette-row");
    expect(rows).toHaveLength(6);
    expect(window.document.querySelectorAll(".node")).toHaveLength(0);
    expect(window.document.getElementById("empty")?.hidden).toBe(false);

    rows[0].click();
    rows[1].click();
    expect(window.document.querySelectorAll(".node")).toHaveLength(2);
    expect(window.document.getElementById("empty")?.hidden).toBe(true);
    expect(window.document.getElementById("counts")?.textContent).toBe("2 düğüm · 0 bağlantı");
    dom.window.close();
  });

  it("connects two cards with one orthogonal line", async () => {
    const { dom } = renderCanvas();
    const { window } = dom;
    await tick();

    const rows = window.document.querySelectorAll<HTMLButtonElement>(".palette-row");
    rows[0].click();
    rows[1].click();
    // Adding set the selection; Escape drops it so the next click only selects.
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" }));
    clickCard(window, 0);
    expect(window.document.getElementById("node-name")).toBeTruthy();
    clickCard(window, 1);

    const lines = window.document.querySelectorAll("polyline");
    expect(lines).toHaveLength(1);
    const points = lines[0].getAttribute("points") ?? "";
    expect(points.split(" ")).toHaveLength(4);
    expect(window.document.getElementById("counts")?.textContent).toBe("2 düğüm · 1 bağlantı");
    dom.window.close();
  });

  it("shows the selected node in the inspector and renames it", async () => {
    const { dom } = renderCanvas();
    const { window } = dom;
    await tick();

    window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    clickCard(window, 0);

    const name = window.document.getElementById("node-name") as HTMLInputElement;
    expect(name.value).toBe("Servis 1");
    expect(window.document.getElementById("node-kind")?.textContent).toBe("service");
    expect(window.document.getElementById("connections")?.textContent).toContain("Bağlantı yok");

    name.value = "Auth Service";
    name.dispatchEvent(new window.Event("input", { bubbles: true }));
    expect(window.document.querySelector(".node-title")?.textContent).toBe("Auth Service");
    expect(window.document.getElementById("layers")?.textContent).toContain("Auth Service");
    dom.window.close();
  });

  it("saves through POST /api/projects/{id}/revisions with the canvas state", async () => {
    const { dom, calls } = renderCanvas();
    const { window } = dom;
    await tick();

    const rows = window.document.querySelectorAll<HTMLButtonElement>(".palette-row");
    rows[0].click();
    rows[1].click();
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" }));
    clickCard(window, 0);
    clickCard(window, 1);

    const save = window.document.getElementById("save") as HTMLButtonElement;
    expect(save.disabled).toBe(false);
    save.click();
    await tick();

    const posted = calls.find((call) => call.method === "POST");
    expect(posted?.url).toBe("/api/projects/p1/revisions");
    const body = posted?.body as { state: { nodes: unknown[]; edges: unknown[] }; source: string };
    expect(body.state.nodes).toHaveLength(2);
    expect(body.state.edges).toHaveLength(1);
    expect(body.source).toBe("canvas");
    expect(window.document.getElementById("save-state")?.textContent).toBe("kaydedildi");
    dom.window.close();
  });

  it("keeps Save disabled on an empty canvas and says why", async () => {
    const { dom } = renderCanvas();
    const { window } = dom;
    await tick();

    const save = window.document.getElementById("save") as HTMLButtonElement;
    // No node is selected yet, so the form is hidden; add one so Save is visible.
    window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Delete" }));
    expect(window.document.querySelectorAll(".node")).toHaveLength(0);
    expect(save.disabled).toBe(true);
    expect(window.document.getElementById("save-reason")?.textContent).toContain("invalid_state");
    dom.window.close();
  });

  it("reports a failed project load and keeps Save disabled", async () => {
    const { dom, calls } = renderCanvas({ projectsFails: true });
    const { window } = dom;
    await tick();

    const banner = window.document.getElementById("banner");
    expect(banner?.hidden).toBe(false);
    expect(window.document.getElementById("banner-code")?.textContent).toBe("unauthorized");
    expect(window.document.getElementById("save") as HTMLButtonElement).toMatchObject({ disabled: true });
    expect(calls.filter((call) => call.method === "POST")).toHaveLength(0);
    dom.window.close();
  });
});
