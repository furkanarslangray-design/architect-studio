import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import { JSDOM } from "jsdom";
import type { DOMWindow } from "jsdom";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { CANVAS_PAGE, renderCanvasPage } from "../src/canvas-page";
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

  it("serves the canvas at /canvas and under /workspace/:id", async () => {
    for (const path of ["/canvas", "/workspace/demo-project", "/workspace/demo-project/uret"]) {
      const response = await fetch(`${baseUrl}${path}`);
      expect(response.status, path).toBe(200);
      expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
      const html = await response.text();
      expect(html).toContain('id="palette"');
      expect(html).toContain('id="canvas"');
      expect(html).toContain('id="inspector"');
      expect(html).toContain('id="run-view"');
    }
  });

  it("redirects the bare host to the sign-in page", async () => {
    const response = await fetch(`${baseUrl}/`, { redirect: "manual" });
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/giris");
    expect(response.headers.get("cache-control")).toBe("no-store");

    const signIn = await fetch(`${baseUrl}/giris`, { redirect: "manual" });
    expect(signIn.status).toBe(200);
    expect(signIn.headers.get("content-type")).toBe("text/html; charset=utf-8");
  });

  it("carries the layout, tokens and node kinds from FRONTEND.md", () => {
    for (const token of ["#0A0D0C", "#111615", "#141A18", "#222A27", "#E2E8E5", "#98A59F", "#5EEAD4"]) {
      expect(CANVAS_PAGE).toContain(token);
    }
    expect(CANVAS_PAGE).toContain("196px");
    expect(CANVAS_PAGE).toContain("280px");
    expect(CANVAS_PAGE).toContain("38px");
    expect(CANVAS_PAGE).toContain("44px");
    expect(CANVAS_PAGE).toContain("background-size: 16px 16px");
    expect(CANVAS_PAGE).toContain("width: 200px; height: 96px");
    for (const kind of ["service", "database", "queue"]) {
      expect(CANVAS_PAGE).toContain(`data-kind="${kind}"`);
    }
    // The extra palette shapes are roles on an allowed kind, never invented kinds.
    for (const role of ["gateway", "worker", "cache"]) {
      expect(CANVAS_PAGE).toContain(`data-role="${role}"`);
    }
    for (const kind of ["gateway", "worker", "cache"]) {
      expect(CANVAS_PAGE).not.toContain(`data-kind="${kind}"`);
    }
    // Every action talks to a real route.
    expect(CANVAS_PAGE).toContain('"/api/projects/" + encodeURIComponent(projectId) + "/canvas"');
    expect(CANVAS_PAGE).toContain('"/api/preview"');
    expect(CANVAS_PAGE).toContain('"/api/generate"');
    expect(CANVAS_PAGE).toContain('"/api/sandbox"');
    // The chat panel proposes edits and only writes through the approval button.
    expect(CANVAS_PAGE).toContain('id="chat-form"');
    expect(CANVAS_PAGE).toContain('id="chat-apply"');
    expect(CANVAS_PAGE).toContain('id="chat-discard"');
    expect(CANVAS_PAGE).toContain('"/api/chat"');
  });
});

interface FakeCall {
  method: string;
  url: string;
  body: unknown;
  headers: Record<string, string>;
}

interface FakeResponse {
  ok: boolean;
  status: number;
  headers: { get: (name: string) => string | null };
  json: () => Promise<unknown>;
  arrayBuffer: () => Promise<ArrayBuffer>;
}

type Handler = () => FakeResponse | Promise<FakeResponse>;

function response(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
  bytes = 2048,
): FakeResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => headers[name.toLowerCase()] ?? null },
    json: () => Promise.resolve(body),
    arrayBuffer: () => Promise.resolve(new ArrayBuffer(bytes)),
  };
}

const PREVIEW_BODY = {
  locale: "tr",
  state: { version: 1, nodes: [], edges: [], decisions: [], entities: [] },
  diagram: "flowchart LR",
  files: { "ARCHITECTURE.md": "# Mimari" },
  summary: { nodes: 1, edges: 0, entities: 0, decisions: 0, tasks: 1, waves: 1, tokenizer: "o200k" },
  tasks: [],
  metrics: [],
  validation: { ok: true, passRate: 1, unresolvedRefs: 0, deterministicCoverage: 1, checksRun: 15, issues: [] },
  artifacts: ["openapi.yaml", "ARCHITECTURE.md", "TASKS.md"],
};

const SANDBOX_BODY = {
  driver: "temp-dir",
  isolation: "temp-dir",
  exitCode: 0,
  stdout: "package ok\nrunning tests",
  stderr: "warning: no lockfile",
  durationMs: 1200,
  timedOut: false,
  command: "pnpm test",
  workspace: "/tmp/architect-check",
  resolved: "temp-dir",
  requested: "auto",
  fallback: false,
  files: 12,
  validation: { ok: true, passRate: 1, unresolvedRefs: 0, deterministicCoverage: 1, checksRun: 15, issues: [] },
};

/**
 * Runs the page's own script against a stubbed API. Every call is recorded, so a
 * test can prove what the canvas asked for and what it sent.
 */
function renderCanvas(
  options: { routes?: Record<string, Handler>; path?: string; storage?: Record<string, string>; html?: string } = {},
) {
  const calls: FakeCall[] = [];
  const routes: Record<string, Handler> = {
    "GET /api/projects": () =>
      response(200, {
        projects: [{ id: "p1", name: "Demo", createdAt: "2026-12-14T00:00:00.000Z", revisionCount: 0 }],
        mode: "file",
      }),
    "GET /api/projects/p1": () =>
      response(200, {
        project: { id: "p1", name: "Demo", createdAt: "2026-12-14T00:00:00.000Z", revisionCount: 0 },
        revisions: [],
        packages: 0,
      }),
    "GET /api/projects/p1/canvas": () =>
      response(200, {
        project: { id: "p1", name: "Demo", createdAt: "2026-12-14T00:00:00.000Z", revisionCount: 0 },
        version: null,
        revisionId: null,
        state: null,
        revisions: [],
        packages: 0,
      }),
    "PUT /api/projects/p1/canvas": () =>
      response(201, {
        revision: { id: "r1", projectId: "p1", message: "", source: "canvas", createdAt: "2026-12-14T00:00:00.000Z", state: PREVIEW_BODY.state },
        version: "r1",
        revisionId: "r1",
      }),
    "GET /api/me": () =>
      response(200, {
        user: { id: "local", plan: "pro" },
        trial: { endsAt: null, active: false },
        quotas: {},
      }),
    "POST /api/projects/p1/revisions": () =>
      response(201, {
        revision: { id: "r1", projectId: "p1", message: "", source: "canvas", createdAt: "2026-12-14T00:00:00.000Z" },
      }),
    "POST /api/generate": () =>
      response(
        200,
        {},
        {
          "content-type": "application/zip",
          "content-disposition": 'attachment; filename="agent-package.zip"',
          "x-validation": "ok",
          "x-task-count": "4",
          "x-entities": "1",
          "x-package-sha256": "a".repeat(64),
          "x-metrics-passed": "15/15",
          "x-tokenizer": "o200k",
          "x-locale": "tr",
        },
      ),
    "POST /api/sandbox": () => response(200, SANDBOX_BODY),
    "POST /api/preview": () => response(200, PREVIEW_BODY),
    ...options.routes,
  };

  const dom = new JSDOM(options.html ?? CANVAS_PAGE, {
    url: `http://127.0.0.1${options.path ?? "/canvas"}`,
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
        const answer = handler ? handler() : response(404, { error: "Unknown", code: "not_found" });
        return Promise.resolve(answer);
      };
      const store = (window as unknown as { localStorage: Storage }).localStorage;
      store.clear();
      for (const [key, value] of Object.entries(options.storage ?? {})) store.setItem(key, value);
    },
  });

  return { dom, calls };
}

const wait = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));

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
    await wait();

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
    await wait();

    const rows = window.document.querySelectorAll<HTMLButtonElement>(".palette-row");
    rows[0].click();
    rows[1].click();
    // Adding set the selection; Escape drops it so the next click only selects.
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" }));
    clickCard(window, 0);
    clickCard(window, 1);

    const lines = window.document.querySelectorAll("polyline[data-edge]");
    expect(lines).toHaveLength(1);
    expect((lines[0].getAttribute("points") ?? "").split(" ")).toHaveLength(4);
    expect(window.document.getElementById("counts")?.textContent).toBe("2 düğüm · 1 bağlantı");
    dom.window.close();
  });

  it("shows the selected node in the inspector and renames it", async () => {
    const { dom } = renderCanvas();
    const { window } = dom;
    await wait();

    window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    clickCard(window, 0);

    const name = window.document.getElementById("node-name") as HTMLInputElement;
    expect(name.value).toBe("Servis 1");
    const kind = window.document.getElementById("node-kind") as HTMLSelectElement;
    expect(kind.value).toBe("service");
    expect(kind.options).toHaveLength(8);
    expect(window.document.querySelector(".node-kind")?.textContent).toBe("Servis");
    expect(window.document.getElementById("connections")?.textContent).toContain("Bağlantı yok");

    name.value = "Auth Service";
    name.dispatchEvent(new window.Event("input", { bubbles: true }));
    expect(window.document.querySelector(".node-title")?.textContent).toBe("Auth Service");
    expect(window.document.getElementById("layers")?.textContent).toContain("Auth Service");
    dom.window.close();
  });

  it("saves through PUT /api/projects/{id}/canvas with the version and canvas state", async () => {
    const { dom, calls } = renderCanvas();
    const { window } = dom;
    await wait();

    const rows = window.document.querySelectorAll<HTMLButtonElement>(".palette-row");
    rows[0].click();
    rows[1].click();
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" }));
    clickCard(window, 0);
    clickCard(window, 1);

    const save = window.document.getElementById("save") as HTMLButtonElement;
    expect(save.disabled).toBe(false);
    save.click();
    await wait();

    const posted = calls.find((call) => call.method === "PUT" && call.url.includes("/canvas"));
    expect(posted?.url).toBe("/api/projects/p1/canvas");
    const body = posted?.body as { state: { nodes: unknown[]; edges: unknown[] }; source: string; version: string | null };
    expect(body.state.nodes).toHaveLength(2);
    expect(body.state.edges).toHaveLength(1);
    expect(body.source).toBe("canvas");
    expect(body.version).toBeNull();
    expect(window.document.getElementById("save-state")?.textContent).toBe("kaydedildi");
    dom.window.close();
  });

  function chatAnswer(source: string) {
    return {
      ...PREVIEW_BODY,
      chat: {
        reply: "Cache eklendi.",
        changes: [{ type: "node", action: "added", target: "Cache", detail: "database/cache" }],
        source,
        intent: "add-cache",
        notes: [],
      },
    };
  }

  function chatRoutes(source = "deterministic") {
    return { "POST /api/chat": () => response(200, chatAnswer(source)) };
  }

  async function askChat(window: DOMWindow) {
    (window.document.getElementById("chat-input") as HTMLTextAreaElement).value = "Redis cache ekle";
    window.document
      .getElementById("chat-form")!
      .dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
    await wait();
  }

  it("shows a chat proposal and writes nothing until it is approved", async () => {
    const { dom, calls } = renderCanvas({ routes: chatRoutes() });
    const { window } = dom;
    await wait();
    await askChat(window);

    const body = calls.find((call) => call.method === "POST" && call.url === "/api/chat")?.body as {
      demo?: boolean;
      message: string;
      apiKey?: string;
    };
    expect(body.message).toBe("Redis cache ekle");
    expect(body.demo).toBe(true);
    expect(body.apiKey).toBeUndefined();
    expect(window.document.getElementById("chat-reply")?.textContent).toBe("Cache eklendi.");
    expect(window.document.getElementById("chat-proposal")?.hidden).toBe(false);
    expect(window.document.getElementById("chat-changes")?.textContent).toContain("Cache");
    // A proposal is not a write: nothing reached the canvas or the revisions.
    expect(calls.some((call) => call.method === "PUT")).toBe(false);
    expect(window.document.getElementById("save-state")?.textContent).toBe("kaydedilmedi");
    dom.window.close();
  });

  it("saves an approved chat proposal as a chat revision", async () => {
    const { dom, calls } = renderCanvas({ routes: chatRoutes("llm") });
    const { window } = dom;
    await wait();
    await askChat(window);

    const apply = window.document.getElementById("chat-apply") as HTMLButtonElement;
    expect(apply.disabled).toBe(false);
    apply.click();
    await wait();

    const body = calls.find((call) => call.method === "PUT" && call.url.includes("/canvas"))?.body as {
      source: string;
      message: string;
      version: string | null;
      state: unknown;
    };
    expect(body.source).toBe("chat");
    expect(body.message).toBe("Redis cache ekle");
    expect(body.version).toBeNull();
    expect(body.state).toEqual(PREVIEW_BODY.state);
    expect(window.document.getElementById("save-state")?.textContent).toBe("kaydedildi");
    expect(window.document.getElementById("chat-proposal")?.hidden).toBe(true);
    dom.window.close();
  });

  it("drops a discarded proposal without writing", async () => {
    const { dom, calls } = renderCanvas({ routes: chatRoutes() });
    const { window } = dom;
    await wait();
    await askChat(window);

    (window.document.getElementById("chat-discard") as HTMLButtonElement).click();
    await wait();

    expect(window.document.getElementById("chat-proposal")?.hidden).toBe(true);
    expect(calls.some((call) => call.method === "PUT")).toBe(false);
    dom.window.close();
  });

  it("shows a 409 conflict banner when another tab saved first", async () => {
    const { dom, calls } = renderCanvas({
      routes: {
        "PUT /api/projects/p1/canvas": () =>
          response(409, {
            error: "The canvas changed in another tab.",
            code: "version_conflict",
            currentVersion: "r2",
            currentRevisionId: "r2",
            currentState: null,
          }),
      },
    });
    const { window } = dom;
    await wait();
    window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    (window.document.getElementById("save") as HTMLButtonElement).click();
    await wait();

    expect(calls.some((call) => call.method === "PUT" && call.url === "/api/projects/p1/canvas")).toBe(true);
    expect(window.document.getElementById("banner")?.hidden).toBe(false);
    expect(window.document.getElementById("banner-code")?.textContent).toBe("version_conflict");
    expect(window.document.getElementById("save-state")?.textContent).toBe("kaydedilemedi");
    dom.window.close();
  });

  it("renders the server canvas revision and saves the next edit against that version", async () => {
    const serverState = {
      version: 1,
      nodes: [
        { id: "a", kind: "service", name: "Orders API", props: { x: 40, y: 80, port: 8080 } },
        { id: "b", kind: "database", name: "Orders DB", props: { x: 300, y: 80 } },
      ],
      edges: [{ id: "e1", from: "a", to: "b", protocol: "sql" }],
      decisions: [],
      entities: [],
    };
    const { dom, calls } = renderCanvas({
      path: "/workspace/p1",
      routes: {
        "GET /api/projects/p1/canvas": () =>
          response(200, {
            project: { id: "p1", name: "Shop", createdAt: "2026-12-14T00:00:00.000Z", revisionCount: 2 },
            version: "rev-2",
            revisionId: "rev-2",
            state: serverState,
            revisions: [{ id: "rev-2" }, { id: "rev-1" }],
            packages: 0,
          }),
        "PUT /api/projects/p1/canvas": () =>
          response(201, {
            revision: { id: "rev-3", projectId: "p1", message: "", source: "canvas", createdAt: "2026-12-18T00:00:00.000Z" },
            version: "rev-3",
            revisionId: "rev-3",
          }),
      },
    });
    const { window } = dom;
    await wait();

    expect(window.document.querySelectorAll(".node")).toHaveLength(2);
    expect(window.document.querySelectorAll("polyline[data-edge]")).toHaveLength(1);
    expect(window.document.getElementById("save-state")?.textContent).toBe("kaydedildi");
    expect(window.document.getElementById("workspace-name")?.textContent).toContain("Shop");

    window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    (window.document.getElementById("save") as HTMLButtonElement).click();
    await wait();
    const put = calls.find((call) => call.method === "PUT");
    const body = put?.body as { version: string; state: { nodes: unknown[] } };
    expect(body.version).toBe("rev-2");
    expect(body.state.nodes).toHaveLength(3);
    expect(window.document.getElementById("save-state")?.textContent).toBe("kaydedildi");
    dom.window.close();
  });

  it("offers a reload on 409 and loads the latest revision from the server", async () => {
    let reloaded = false;
    const latestState = {
      version: 1,
      nodes: [{ id: "z", kind: "service", name: "Newest API", props: { x: 40, y: 80 } }],
      edges: [],
      decisions: [],
      entities: [],
    };
    const { dom, calls } = renderCanvas({
      path: "/workspace/p1",
      routes: {
        "GET /api/projects/p1/canvas": () =>
          response(200, reloaded
            ? {
                project: { id: "p1", name: "Demo", createdAt: "2026-12-14T00:00:00.000Z", revisionCount: 1 },
                version: "rev-9",
                revisionId: "rev-9",
                state: latestState,
                revisions: [{ id: "rev-9" }],
                packages: 0,
              }
            : {
                project: { id: "p1", name: "Demo", createdAt: "2026-12-14T00:00:00.000Z", revisionCount: 0 },
                version: null,
                revisionId: null,
                state: null,
                revisions: [],
                packages: 0,
              }),
        "PUT /api/projects/p1/canvas": () =>
          response(409, {
            error: "The canvas changed in another tab.",
            code: "version_conflict",
            currentVersion: "rev-9",
            currentRevisionId: "rev-9",
            currentState: latestState,
          }),
      },
    });
    const { window } = dom;
    await wait();
    window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    (window.document.getElementById("save") as HTMLButtonElement).click();
    await wait();

    const reload = window.document.getElementById("reload-latest") as HTMLButtonElement;
    expect(window.document.getElementById("banner")?.hidden).toBe(false);
    expect(reload.hidden).toBe(false);
    reloaded = true;
    reload.click();
    await wait(80);

    expect(calls.filter((call) => call.method === "GET" && call.url === "/api/projects/p1/canvas")).toHaveLength(2);
    expect(window.document.querySelectorAll(".node")).toHaveLength(1);
    expect(window.document.querySelector(".node-title")?.textContent).toBe("Newest API");
    expect(window.document.getElementById("banner")?.hidden).toBe(true);
    expect(window.document.getElementById("save-state")?.textContent).toBe("kaydedildi");
    dom.window.close();
  });

  it("warns before leaving when there are unsaved changes", async () => {
    const { dom } = renderCanvas({ path: "/workspace/p1" });
    const { window } = dom;
    await wait();

    const clean = new window.Event("beforeunload", { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);

    window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    const dirty = new window.Event("beforeunload", { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
    dom.window.close();
  });

  it("zooms with the toolbar and keyboard and resets to 100%", async () => {
    const { dom } = renderCanvas({ path: "/workspace/p1" });
    const { window } = dom;
    await wait();

    (window.document.getElementById("zoom-in") as HTMLButtonElement).click();
    expect(window.document.getElementById("zoom-level")?.textContent).toBe("120%");
    (window.document.getElementById("zoom-out") as HTMLButtonElement).click();
    expect(window.document.getElementById("zoom-level")?.textContent).toBe("100%");
    const canvas = window.document.getElementById("canvas") as HTMLElement;
    canvas.dispatchEvent(new window.KeyboardEvent("keydown", { key: "+", bubbles: true }));
    expect(window.document.getElementById("zoom-level")?.textContent).toBe("120%");
    canvas.dispatchEvent(new window.KeyboardEvent("keydown", { key: "0", bubbles: true }));
    expect(window.document.getElementById("zoom-level")?.textContent).toBe("100%");
    dom.window.close();
  });

  it("serves the canvas in the chosen language and sends that locale to the API", async () => {
    const html = renderCanvasPage("de");
    expect(html).toContain('<html lang="de">');
    expect(html).toContain("Architektur-Canvas");
    expect(html).not.toContain('locale: "tr"');

    const { dom, calls } = renderCanvas({ path: "/workspace/p1", html });
    const { window } = dom;
    await wait();
    window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    (window.document.getElementById("preview") as HTMLButtonElement).click();
    await wait(100);
    const preview = calls.find((call) => call.method === "POST" && call.url === "/api/preview");
    expect((preview?.body as { locale: string } | undefined)?.locale).toBe("de");
    expect(window.document.getElementById("save-state")?.textContent).toBeTruthy();
    dom.window.close();
  });

  it("keeps Save and the run buttons off on an empty canvas and says why", async () => {
    const { dom } = renderCanvas();
    const { window } = dom;
    await wait();

    const save = window.document.getElementById("save") as HTMLButtonElement;
    const generate = window.document.getElementById("generate") as HTMLButtonElement;
    const preview = window.document.getElementById("preview") as HTMLButtonElement;
    expect(generate.disabled).toBe(true);
    expect(preview.disabled).toBe(true);
    expect(generate.getAttribute("title")).toContain("en az bir düğüm");

    window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Delete" }));
    expect(window.document.querySelectorAll(".node")).toHaveLength(0);
    expect(save.disabled).toBe(true);
    expect(window.document.getElementById("save-reason")?.textContent).toContain("invalid_state");
    dom.window.close();
  });

  it("reads the CSRF token before creating the first project", async () => {
    const { dom, calls } = renderCanvas({
      routes: {
        "GET /api/me": () =>
          response(200, {
            user: { id: "u1", plan: "free" },
            csrfToken: "tok-1",
            trial: { endsAt: null, active: false },
            quotas: {},
          }),
        "GET /api/projects": () => response(200, { projects: [], mode: "file" }),
        "POST /api/projects": () =>
          response(201, {
            project: { id: "p1", name: "Demo", createdAt: "2026-12-14T00:00:00.000Z", revisionCount: 0 },
          }),
      },
    });
    await wait(80);

    const order = calls.map((call) => `${call.method} ${call.url}`);
    expect(order.indexOf("GET /api/me")).toBeGreaterThanOrEqual(0);
    expect(order.indexOf("GET /api/me")).toBeLessThan(order.indexOf("POST /api/projects"));
    const created = calls.find((call) => call.method === "POST" && call.url === "/api/projects");
    expect(created?.headers["X-CSRF-Token"]).toBe("tok-1");
    dom.window.close();
  });

  it("fits seeded nodes inside the canvas on a narrow screen", async () => {
    const html = renderCanvasPage("tr");
    const { dom } = renderCanvas({ html, path: "/canvas?pattern=monolith" });
    const { window } = dom;
    await wait();
    expect(window.document.querySelectorAll(".node")).toHaveLength(3);
    expect(html).toContain("function fitView()");
    expect(html).toContain('window.addEventListener("resize"');
    // Reduced motion must not cancel the zoom/pan transform on the stage.
    expect(html).not.toContain(".stage { transform: none !important; }");
    dom.window.close();
  });

  it("reports a failed project load and keeps the buttons off", async () => {
    const { dom, calls } = renderCanvas({
      routes: { "GET /api/projects": () => response(401, { error: "Unauthorized", code: "unauthorized" }) },
    });
    const { window } = dom;
    await wait();

    const banner = window.document.getElementById("banner");
    expect(banner?.hidden).toBe(false);
    expect(window.document.getElementById("banner-code")?.textContent).toBe("unauthorized");
    expect(window.document.getElementById("save") as HTMLButtonElement).toMatchObject({ disabled: true });
    expect(window.document.getElementById("generate") as HTMLButtonElement).toMatchObject({ disabled: true });
    expect(calls.filter((call) => call.method === "POST")).toHaveLength(0);
    dom.window.close();
  });
});

describe("run flow", () => {
  it("sends the canvas state to /api/generate and then /api/sandbox", async () => {
    const { dom, calls } = renderCanvas();
    const { window } = dom;
    await wait();

    window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    (window.document.getElementById("generate") as HTMLButtonElement).click();
    await wait(120);

    const generate = calls.find((call) => call.method === "POST" && call.url === "/api/generate");
    expect(generate).toBeTruthy();
    const body = generate?.body as { state: { nodes: { kind: string }[]; edges: unknown[] }; locale: string };
    expect(body.state.nodes).toHaveLength(1);
    expect(body.state.nodes[0].kind).toBe("service");
    expect(body.state.edges).toHaveLength(0);
    expect(body.locale).toBe("tr");

    const sandbox = calls.find((call) => call.method === "POST" && call.url === "/api/sandbox");
    expect(sandbox).toBeTruthy();
    expect((sandbox?.body as { sandbox: string } | undefined)?.sandbox).toBe("auto");

    expect(window.document.getElementById("run-view")?.hidden).toBe(false);
    expect(window.document.getElementById("canvas-view")?.hidden).toBe(true);
    dom.window.close();
  });

  it("shows stdout, stderr and exitCode from the sandbox answer", async () => {
    const { dom } = renderCanvas();
    const { window } = dom;
    await wait();

    window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    (window.document.getElementById("generate") as HTMLButtonElement).click();
    await wait(120);

    const logText = window.document.getElementById("log")?.textContent ?? "";
    expect(logText).toContain("package ok");
    expect(logText).toContain("running tests");
    const errors = [...window.document.querySelectorAll(".log .err")].map((node) => node.textContent);
    expect(errors.join(" ")).toContain("warning: no lockfile");
    expect(window.document.getElementById("exit-code")?.textContent).toContain("exitCode 0");

    // The ZIP answer's headers are shown as well.
    const meta = window.document.getElementById("meta")?.textContent ?? "";
    expect(meta).toContain("görev");
    expect(meta).toContain("doğrulama");
    expect(window.document.getElementById("download")?.hidden).toBe(false);

    const steps = [...window.document.querySelectorAll("#steps .step")];
    expect(steps).toHaveLength(4);
    expect(steps[2].className).toContain("done");
    dom.window.close();
  });

  it("shows Üretiliyor… and keeps the button off while the request runs", async () => {
    let release: (value: FakeResponse) => void = () => undefined;
    const pending = new Promise<FakeResponse>((resolve) => {
      release = resolve;
    });
    const { dom } = renderCanvas({ routes: { "POST /api/generate": () => pending } });
    const { window } = dom;
    await wait();

    window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    const generate = window.document.getElementById("generate") as HTMLButtonElement;
    generate.click();
    await wait();

    expect(generate.textContent).toBe("Üretiliyor…");
    expect(generate.disabled).toBe(true);
    expect((window.document.getElementById("preview") as HTMLButtonElement).disabled).toBe(true);

    release(
      response(200, {}, { "content-type": "application/zip", "x-validation": "ok", "x-task-count": "1", "x-package-sha256": "b".repeat(64) }),
    );
    await wait(120);
    expect(generate.textContent).toBe("Üret");
    expect(generate.disabled).toBe(false);
    dom.window.close();
  });

  it("shows a 402 banner with the code and the reason and stops the run", async () => {
    const { dom, calls } = renderCanvas({
      routes: {
        "POST /api/generate": () =>
          response(402, {
            error: "The monthly allowance of 50 calls is used up.",
            code: "payment_required",
            reason: "quota_exhausted",
            plan: "free",
            action: "generate",
            limit: 50,
            used: 50,
          }),
      },
    });
    const { window } = dom;
    await wait();

    window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    (window.document.getElementById("generate") as HTMLButtonElement).click();
    await wait(120);

    const banner = window.document.getElementById("run-banner");
    expect(banner?.hidden).toBe(false);
    expect(window.document.getElementById("run-banner-code")?.textContent).toBe("payment_required");
    expect(window.document.getElementById("run-banner-text")?.textContent).toContain("quota_exhausted");
    expect(banner?.className).toContain("danger");
    expect(calls.some((call) => call.url === "/api/sandbox")).toBe(false);
    const steps = [...window.document.querySelectorAll("#steps .step")];
    expect(steps[1].className).toContain("failed");
    dom.window.close();
  });

  it("shows a 503 banner with billing_disabled from the preview call", async () => {
    const { dom } = renderCanvas({
      routes: {
        "POST /api/preview": () => response(503, { message: "billing_disabled", code: "billing_disabled" }),
      },
    });
    const { window } = dom;
    await wait();

    window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    (window.document.getElementById("preview") as HTMLButtonElement).click();
    await wait(120);

    expect(window.document.getElementById("run-view")?.hidden).toBe(false);
    expect(window.document.getElementById("run-banner")?.hidden).toBe(false);
    expect(window.document.getElementById("run-banner-code")?.textContent).toBe("billing_disabled");
    expect(window.document.getElementById("run-banner-text")?.textContent).toContain("Uç şu an kapalı");
    dom.window.close();
  });

  it("previews through /api/preview and shows the summary", async () => {
    const { dom, calls } = renderCanvas();
    const { window } = dom;
    await wait();

    window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    (window.document.getElementById("preview") as HTMLButtonElement).click();
    await wait(120);

    const preview = calls.find((call) => call.method === "POST" && call.url === "/api/preview");
    expect(preview).toBeTruthy();
    expect((preview?.body as { state: { nodes: unknown[] } } | undefined)?.state.nodes).toHaveLength(1);

    const stats = window.document.getElementById("preview-stats")?.textContent ?? "";
    expect(stats).toContain("düğüm");
    expect(stats).toContain("1");
    const tags = window.document.getElementById("preview-tags")?.textContent ?? "";
    expect(tags).toContain("openapi.yaml");
    expect(window.document.getElementById("preview-result")?.hidden).toBe(false);
    dom.window.close();
  });

  it("maps an old cached state onto the node kinds the server accepts", async () => {
    const legacy = {
      version: 1,
      nodes: [
        { id: "a", kind: "gateway", name: "API Gateway", props: { x: 0, y: 0 } },
        { id: "b", kind: "worker", name: "İşçi", props: { x: 260, y: 0 } },
        { id: "c", kind: "cache", name: "Redis", props: { x: 520, y: 0 } },
        { id: "d", kind: "service", name: "Auth", props: { x: 780, y: 0 } },
      ],
      edges: [
        { id: "e1", from: "a", to: "b", protocol: "http" },
        { id: "e2", from: "b", to: "gitlab", protocol: "http" },
      ],
      decisions: [],
      entities: [],
    };
    const { dom, calls } = renderCanvas({
      path: "/workspace/p1",
      storage: { "architect-studio:canvas:p1": JSON.stringify(legacy) },
    });
    const { window } = dom;
    await wait();

    expect(window.document.querySelectorAll(".node")).toHaveLength(4);
    // The edge to a node that does not exist is dropped.
    expect(window.document.querySelectorAll("polyline[data-edge]")).toHaveLength(1);

    (window.document.getElementById("generate") as HTMLButtonElement).click();
    await wait(120);
    const generate = calls.find((call) => call.method === "POST" && call.url === "/api/generate");
    expect(generate).toBeTruthy();
    const sent = (generate?.body as { state: { nodes: { kind: string; props: { role?: string } }[] } } | undefined)
      ?.state.nodes ?? [];
    const nodes = sent;
    const allowed = ["service", "database", "queue", "external", "ui"];
    for (const node of nodes) expect(allowed).toContain(node.kind);
    expect(nodes.map((node) => node.props.role ?? "")).toEqual(["gateway", "worker", "cache", ""]);
    dom.window.close();
  });

  it("runs the preview straight away when the URL asks for it", async () => {
    const { dom, calls } = renderCanvas({ path: "/workspace/p1/uret?mod=preview" });
    await wait(120);

    expect(calls.some((call) => call.method === "POST" && call.url === "/api/preview")).toBe(true);
    expect(dom.window.document.getElementById("run-view")?.hidden).toBe(false);
    expect(dom.window.document.getElementById("preview-result")?.hidden).toBe(false);
    dom.window.close();
  });
});

describe("canvas library drawer and extras", () => {
  it("opens the library, filters/searches, adds the selected card to the canvas centre and closes with Esc", async () => {
    const { dom } = renderCanvas({ storage: { "architect-canvas-tour": "1" } });
    const { window } = dom;
    await wait();

    const drawer = window.document.getElementById("library-drawer") as HTMLElement;
    const open = window.document.getElementById("library-open") as HTMLButtonElement;
    expect(drawer.hidden).toBe(true);
    open.click();
    expect(drawer.hidden).toBe(false);
    const chips = [...drawer.querySelectorAll<HTMLButtonElement>(".filter-chip")];
    expect(chips.map((chip) => chip.textContent)).toEqual(["Tümü", "Desenler", "Teknoloji", "Veri", "İstemci"]);
    const total = drawer.querySelectorAll(".library-card-btn").length;
    expect(total).toBeGreaterThanOrEqual(24);

    chips.find((chip) => chip.textContent === "İstemci")?.click();
    const clientCards = drawer.querySelectorAll(".library-card-btn");
    expect(clientCards.length).toBeGreaterThan(0);
    expect(clientCards.length).toBeLessThan(total);

    chips[0].click();
    const search = window.document.getElementById("library-search") as HTMLInputElement;
    search.value = "redis";
    search.dispatchEvent(new window.Event("input", { bubbles: true }));
    const filtered = drawer.querySelectorAll<HTMLButtonElement>(".library-card-btn");
    expect(filtered.length).toBeGreaterThan(0);
    filtered[0].click();
    expect(window.document.getElementById("library-detail")?.hidden).toBe(false);
    expect(window.document.getElementById("library-detail-name")?.textContent).toBeTruthy();
    expect(window.document.querySelectorAll("#library-detail-items li").length).toBeGreaterThan(0);

    (window.document.getElementById("library-add") as HTMLButtonElement).click();
    expect(drawer.hidden).toBe(true);
    expect(window.document.querySelectorAll(".node")).toHaveLength(1);
    const card = window.document.querySelector(".node") as HTMLElement;
    expect(card.style.left).toBe("220px");
    expect(card.style.top).toBe("162px");

    open.click();
    expect(drawer.hidden).toBe(false);
    drawer.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(drawer.hidden).toBe(true);
    dom.window.close();
  });

  it("moves focus through the library cards with the arrow keys", async () => {
    const { dom } = renderCanvas({ storage: { "architect-canvas-tour": "1" } });
    const { window } = dom;
    await wait();
    (window.document.getElementById("library-open") as HTMLButtonElement).click();
    const list = window.document.getElementById("library-list") as HTMLElement;
    const cards = [...list.querySelectorAll<HTMLButtonElement>(".library-card-btn")];
    cards[0].focus();
    list.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    expect(window.document.activeElement).toBe(cards[1]);
    list.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
    expect(window.document.activeElement).toBe(cards[0]);
    dom.window.close();
  });

  it("undoes and redoes node edits with Ctrl+Z / Ctrl+Shift+Z", async () => {
    const { dom } = renderCanvas({ storage: { "architect-canvas-tour": "1" } });
    const { window } = dom;
    await wait();
    window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    expect(window.document.querySelectorAll(".node")).toHaveLength(1);

    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true, cancelable: true }));
    expect(window.document.querySelectorAll(".node")).toHaveLength(0);
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Z", ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }));
    expect(window.document.querySelectorAll(".node")).toHaveLength(1);

    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "z", metaKey: true, bubbles: true, cancelable: true }));
    expect(window.document.querySelectorAll(".node")).toHaveLength(0);
    dom.window.close();
  });

  it("opens the command palette with Ctrl+K, filters, runs with Enter and closes with Esc", async () => {
    const { dom } = renderCanvas({ storage: { "architect-canvas-tour": "1", "architect-theme": "dark" } });
    const { window } = dom;
    await wait();
    const palette = window.document.getElementById("command-palette") as HTMLElement;
    expect(palette.hidden).toBe(true);
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true }));
    expect(palette.hidden).toBe(false);

    const input = window.document.getElementById("command-input") as HTMLInputElement;
    input.value = "tema";
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
    const options = palette.querySelectorAll("#command-list button");
    expect(options.length).toBe(1);
    expect(options[0].textContent).toContain("Tema");
    input.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(palette.hidden).toBe(true);
    expect(window.document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(window.localStorage.getItem("architect-theme")).toBe("light");

    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true }));
    input.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(palette.hidden).toBe(true);
    dom.window.close();
  });

  it("runs auto layout from the toolbar and orders layers left to right", async () => {
    const { dom } = renderCanvas({ path: "/canvas?pattern=monolith", storage: { "architect-canvas-tour": "1" } });
    const { window } = dom;
    await wait();
    // Move every node to the same spot first, then let the layout place them.
    const cards = [...window.document.querySelectorAll<HTMLElement>(".node")];
    expect(cards).toHaveLength(3);
    (window.document.getElementById("auto-layout") as HTMLButtonElement).click();
    const lefts = [...window.document.querySelectorAll<HTMLElement>(".node")].map((card) => parseInt(card.style.left, 10));
    expect(lefts).toEqual([...lefts].sort((a, b) => a - b));
    expect(new Set(lefts).size).toBe(3);
    dom.window.close();
  });

  it("toggles the theme and remembers the choice in localStorage", async () => {
    const { dom } = renderCanvas({ storage: { "architect-canvas-tour": "1", "architect-theme": "dark" } });
    const { window } = dom;
    await wait();
    expect(window.document.documentElement.getAttribute("data-theme")).toBe("dark");
    const toggle = window.document.getElementById("theme-toggle") as HTMLButtonElement;
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    toggle.click();
    expect(window.document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(window.localStorage.getItem("architect-theme")).toBe("light");
    dom.window.close();
  });

  it("shows the four-step tour once and remembers Atla", async () => {
    const first = renderCanvas();
    const firstWindow = first.dom.window;
    await wait();
    const dialog = firstWindow.document.getElementById("tour-dialog") as HTMLElement;
    expect(dialog.hidden).toBe(false);
    expect(firstWindow.document.getElementById("tour-step-title")?.textContent).toBe("Tuval");
    expect(firstWindow.document.querySelectorAll("#tour-steps li")).toHaveLength(4);
    (firstWindow.document.getElementById("tour-next") as HTMLButtonElement).click();
    expect(firstWindow.document.getElementById("tour-step-title")?.textContent).toBe("Kütüphane");
    (firstWindow.document.getElementById("tour-skip") as HTMLButtonElement).click();
    expect(dialog.hidden).toBe(true);
    expect(firstWindow.localStorage.getItem("architect-canvas-tour")).toBe("1");
    first.dom.window.close();

    const second = renderCanvas({ storage: { "architect-canvas-tour": "1" } });
    await wait();
    expect(second.dom.window.document.getElementById("tour-dialog")?.hidden).toBe(true);
    second.dom.window.close();
  });

  it("shows the usage ring for a signed-in account and hides it from guests", async () => {
    const signedIn = renderCanvas({
      storage: { "architect-canvas-tour": "1" },
      routes: {
        "GET /api/quota": () =>
          response(200, {
            plan: "free",
            quota: { generate: { limit: 10, used: 3, remaining: 7 } },
          }),
      },
    });
    await wait(80);
    const chip = signedIn.dom.window.document.getElementById("usage-ring") as HTMLElement;
    expect(chip.hidden).toBe(false);
    expect(signedIn.dom.window.document.getElementById("usage-ring-text")?.textContent).toContain("Pro 3/10");
    signedIn.dom.window.close();

    const guest = renderCanvas({ html: renderCanvasPage("tr", { guest: true }), storage: { "architect-canvas-tour": "1" } });
    await wait();
    expect(guest.dom.window.document.getElementById("usage-ring")?.hidden).toBe(true);
    guest.dom.window.close();
  });
});

describe("CAD UI", () => {
  it("shows live status metrics for nodes, validation and token target", async () => {
    const { dom } = renderCanvas({ storage: { "architect-canvas-tour": "1" } });
    const { window } = dom;
    await wait();
    const doc = window.document;
    expect(doc.getElementById("status-nodes")?.textContent).toBe("0");
    expect(doc.getElementById("status-validation")?.textContent).toBe("100%");
    const initialTokens = Number(doc.getElementById("status-tokens")?.textContent);
    doc.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    doc.querySelectorAll<HTMLButtonElement>(".palette-row")[1].click();
    expect(doc.getElementById("status-nodes")?.textContent).toBe("2");
    expect(doc.getElementById("status-validation")?.textContent).toBe("100%");
    expect(Number(doc.getElementById("status-tokens")?.textContent)).toBeGreaterThan(initialTokens);
    dom.window.close();
  });

  it("saves with Ctrl+S and moves the button through busy, done and error", async () => {
    const { dom, calls } = renderCanvas({ storage: { "architect-canvas-tour": "1" } });
    const { window } = dom;
    await wait();
    window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true, cancelable: true }));
    const save = window.document.getElementById("save") as HTMLButtonElement;
    expect(save.getAttribute("data-state")).toBe("busy");
    expect(save.getAttribute("aria-busy")).toBe("true");
    await wait();
    expect(calls.some((call) => call.method === "PUT" && call.url === "/api/projects/p1/canvas")).toBe(true);
    expect(save.getAttribute("data-state")).toBe("done");
    expect(window.document.getElementById("save-state")?.textContent).toBe("kaydedildi");
    dom.window.close();

    const failed = renderCanvas({
      storage: { "architect-canvas-tour": "1" },
      routes: { "PUT /api/projects/p1/canvas": () => response(500, { error: "Server failed", code: "internal" }) },
    });
    await wait();
    failed.dom.window.document.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    (failed.dom.window.document.getElementById("save") as HTMLButtonElement).click();
    await wait();
    const failedSave = failed.dom.window.document.getElementById("save") as HTMLButtonElement;
    expect(failedSave.getAttribute("data-state")).toBe("error");
    const toast = failed.dom.window.document.getElementById("toast") as HTMLElement;
    expect(toast.hidden).toBe(false);
    expect(toast.textContent).toMatch(/^E500 · /);
    expect(failed.dom.window.document.querySelectorAll("#toast")).toHaveLength(1);
    failed.dom.window.close();
  });

  it("deletes the selected node with Delete and pans with Space + drag", async () => {
    const { dom } = renderCanvas({ storage: { "architect-canvas-tour": "1" } });
    const { window } = dom;
    await wait();
    const doc = window.document;
    const canvas = doc.getElementById("canvas") as HTMLElement;
    doc.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    expect(doc.querySelectorAll(".node")).toHaveLength(1);
    const node = doc.querySelector<HTMLElement>(".node")!;
    node.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, clientX: 10, clientY: 10 }));
    window.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true }));
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Delete", bubbles: true, cancelable: true }));
    expect(doc.querySelectorAll(".node")).toHaveLength(0);

    const stage = doc.getElementById("stage") as HTMLElement;
    const before = stage.style.transform;
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true, cancelable: true }));
    expect(canvas.classList.contains("pan-ready")).toBe(true);
    canvas.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, clientX: 100, clientY: 100 }));
    window.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 140, clientY: 130 }));
    window.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true }));
    window.dispatchEvent(new window.KeyboardEvent("keyup", { key: " ", code: "Space", bubbles: true }));
    expect(canvas.classList.contains("pan-ready")).toBe(false);
    expect(stage.style.transform).not.toBe(before);
    dom.window.close();
  });

  it("lists page navigation commands in the canvas palette", async () => {
    const { dom } = renderCanvas({ storage: { "architect-canvas-tour": "1" } });
    const { window } = dom;
    await wait();
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true }));
    const input = window.document.getElementById("command-input") as HTMLInputElement;
    input.value = "sayfa";
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
    const labels = [...window.document.querySelectorAll("#command-list button")].map((button) => button.textContent || "");
    expect(labels.join(" | ")).toContain("Plan ve kota");
    expect(labels.join(" | ")).toContain("Ayarlar");
    dom.window.close();
  });
});
