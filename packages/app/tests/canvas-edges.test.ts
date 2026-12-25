import { JSDOM } from "jsdom";

import { describe, expect, it } from "vitest";

import { CANVAS_PAGE } from "../src/canvas-page";
import { AUTH_PAGE } from "../src/auth-page";
import { WORKSPACES_PAGE } from "../src/workspaces-page";
import { parseStateReport } from "@architect-studio/core";

interface Call {
  method: string;
  url: string;
  body: unknown;
}

interface SavedState {
  nodes: { name?: string; kind: string; props: { role?: string } }[];
  edges: { type?: string }[];
}

function savedState(calls: Call[]): SavedState {
  const put = calls.filter((call) => call.method === "PUT").pop();
  if (!put) throw new Error("PUT not sent");
  return (put.body as { state: SavedState }).state;
}

function response(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    json: () => Promise.resolve(body),
    arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
  };
}

function renderCanvas(options: { storage?: Record<string, string>; state?: unknown } = {}) {
  const calls: Call[] = [];
  let saves = 0;
  const dom = new JSDOM(CANVAS_PAGE, {
    url: "http://127.0.0.1/canvas",
    runScripts: "dangerously",
    beforeParse(window) {
      (window as unknown as { fetch: unknown }).fetch = (url: string, init?: RequestInit) => {
        const method = (init?.method ?? "GET").toUpperCase();
        const body = init?.body ? JSON.parse(String(init.body)) : undefined;
        calls.push({ method, url: String(url), body });
        if (method === "GET" && url === "/api/projects") {
          return Promise.resolve(
            response(200, {
              projects: [{ id: "p1", name: "Demo", createdAt: "2026-12-14T00:00:00.000Z", revisionCount: 0 }],
              mode: "file",
            }),
          );
        }
        if (method === "GET" && url === "/api/projects/p1/canvas") {
          return Promise.resolve(
            response(200, {
              project: { id: "p1", name: "Demo", createdAt: "2026-12-14T00:00:00.000Z", revisionCount: 0 },
              version: options.state ? "r0" : null,
              revisionId: options.state ? "r0" : null,
              state: options.state ?? null,
              revisions: [],
              packages: 0,
            }),
          );
        }
        if (method === "PUT" && url === "/api/projects/p1/canvas") {
          saves += 1;
          return Promise.resolve(response(201, { version: `r${saves}`, revisionId: `r${saves}` }));
        }
        if (method === "GET" && url === "/api/me") {
          return Promise.resolve(response(200, { user: { id: "local", plan: "pro" }, csrfToken: "csrf" }));
        }
        return Promise.resolve(response(404, { error: "Unknown", code: "not_found" }));
      };
      const store = (window as unknown as { localStorage: Storage }).localStorage;
      store.clear();
      for (const [key, value] of Object.entries(options.storage ?? {})) store.setItem(key, value);
    },
  });
  return { dom, calls };
}

const wait = (ms = 50) => new Promise((resolve) => setTimeout(resolve, ms));

function simulateClick(window: JSDOM["window"], element: Element | null): void {
  if (!element) throw new Error("element missing");
  element.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, clientX: 10, clientY: 10 }));
  element.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true }));
}

function clickCard(window: JSDOM["window"], index: number): void {
  simulateClick(window, window.document.querySelectorAll(".node")[index] ?? null);
}

function addTwoNodes(window: JSDOM["window"]): void {
  const rows = window.document.querySelectorAll<HTMLButtonElement>(".palette-row");
  rows[0].click();
  rows[1].click();
}

function connectTwo(window: JSDOM["window"]): void {
  addTwoNodes(window);
  window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" }));
  clickCard(window, 0);
  clickCard(window, 1);
}

function save(window: JSDOM["window"]): void {
  (window.document.getElementById("save") as HTMLButtonElement).click();
}

describe("edge types", () => {
  it("draws call, event and dependency lines with different style, arrow and pill", async () => {
    const { dom } = renderCanvas();
    const { window } = dom;
    await wait();
    connectTwo(window);
    const doc = window.document;

    const group = doc.querySelector(".edge-group");
    expect(group?.getAttribute("data-edge-type")).toBe("call");
    const line = doc.querySelector<SVGPolylineElement>(".edge-line");
    expect(line?.getAttribute("stroke")).toBe("var(--accent)");
    expect(line?.getAttribute("stroke-dasharray")).toBeNull();
    expect(line?.getAttribute("marker-end")).toBe("url(#arrow-call)");
    expect(doc.querySelector(".edge-pill-text")?.textContent).toBe("Çağrı");
    expect(doc.querySelector(".edge-particles")).toBeNull();
    // The marker is a solid mint triangle; event's marker is hollow purple.
    expect(doc.querySelector("#arrow-call path")?.getAttribute("fill")).toBe("var(--accent)");
    expect(doc.querySelector("#arrow-call path")?.getAttribute("stroke-width")).toBe("0");
    expect(doc.querySelector("#arrow-event path")?.getAttribute("fill")).toBe("var(--surface-base)");
    expect(doc.querySelector("#arrow-event path")?.getAttribute("stroke")).toBe("var(--purple)");
    expect(doc.querySelector("#arrow-dependency path")?.getAttribute("stroke")).toBe("var(--muted)");

    // Select the edge, then switch to event.
    (group as HTMLElement).dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
    expect(doc.getElementById("edge-inspector")?.hidden).toBe(false);
    expect(doc.getElementById("inspector")?.hidden).toBe(true);
    expect(doc.getElementById("edge-summary")?.textContent).toContain("→");
    expect(doc.querySelector('[data-edge-type-option="call"]')?.getAttribute("aria-checked")).toBe("true");

    (doc.querySelector('[data-edge-type-option="event"]') as HTMLButtonElement).click();
    const eventGroup = doc.querySelector(".edge-group");
    expect(eventGroup?.getAttribute("data-edge-type")).toBe("event");
    const eventLine = doc.querySelector<SVGPolylineElement>(".edge-line");
    expect(eventLine?.getAttribute("stroke")).toBe("var(--purple)");
    expect(eventLine?.getAttribute("stroke-dasharray")).toBe("8 6");
    expect(eventLine?.getAttribute("marker-end")).toBe("url(#arrow-event)");
    expect(doc.querySelector(".edge-pill-text")?.textContent).toBe("Olay");
    expect(doc.querySelector(".edge-particles")?.getAttribute("class")).toContain("edge-flow");
    expect(doc.querySelector('[data-edge-type-option="event"]')?.getAttribute("aria-checked")).toBe("true");

    (doc.querySelector('[data-edge-type-option="dependency"]') as HTMLButtonElement).click();
    const depLine = doc.querySelector<SVGPolylineElement>(".edge-line");
    expect(doc.querySelector(".edge-group")?.getAttribute("data-edge-type")).toBe("dependency");
    expect(depLine?.getAttribute("stroke")).toBe("var(--muted)");
    expect(depLine?.getAttribute("stroke-width")).toBe("1.25");
    expect(depLine?.getAttribute("stroke-dasharray")).toBe("2 5");
    expect(depLine?.getAttribute("marker-end")).toBe("url(#arrow-dependency)");
    expect(doc.querySelector(".edge-pill-text")?.textContent).toBe("Bağımlılık");
    expect(doc.querySelector(".edge-particles")).toBeNull();
    dom.window.close();
  });

  it("saves the changed edge type and reloads it; old edges without a type count as call", async () => {
    const { dom, calls } = renderCanvas();
    const { window } = dom;
    await wait();
    connectTwo(window);
    const doc = window.document;
    (doc.querySelector(".edge-group") as HTMLElement).dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
    (doc.querySelector('[data-edge-type-option="event"]') as HTMLButtonElement).click();
    save(window);
    await wait(80);
    const saved = savedState(calls);
    expect(saved.edges[0]?.type).toBe("event");
    // The server schema keeps the field instead of stripping it.
    const parsed = parseStateReport(saved);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.edges[0]?.type).toBe("event");
    dom.window.close();

    // A saved state reloads with the same type.
    const reloaded = renderCanvas({ state: saved });
    await wait();
    expect(reloaded.dom.window.document.querySelector(".edge-group")?.getAttribute("data-edge-type")).toBe("event");
    reloaded.dom.window.close();

    // An old record with no type counts as call and needs no migration.
    const legacy = {
      version: 1,
      nodes: [
        { id: "a", kind: "service", name: "API", props: { x: 0, y: 0 } },
        { id: "b", kind: "database", name: "DB", props: { x: 300, y: 0 } },
      ],
      edges: [{ id: "e1", from: "a", to: "b", protocol: "sql" }],
      decisions: [],
      entities: [],
    };
    const old = renderCanvas({ storage: { "architect-studio:canvas:p1": JSON.stringify(legacy) } });
    await wait();
    const oldDoc = old.dom.window.document;
    expect(oldDoc.querySelector(".edge-group")?.getAttribute("data-edge-type")).toBe("call");
    expect(oldDoc.querySelector(".edge-pill-text")?.textContent).toBe("Çağrı");
    old.dom.window.close();
  });

  it("selects an edge by keyboard and labels it with its type", async () => {
    const { dom } = renderCanvas();
    const { window } = dom;
    await wait();
    connectTwo(window);
    const doc = window.document;
    const group = doc.querySelector<SVGGElement>(".edge-group")!;
    expect(group.getAttribute("tabindex")).toBe("0");
    expect(group.getAttribute("role")).toBe("button");
    expect(group.getAttribute("aria-label")).toContain("Çağrı:");
    group.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(doc.getElementById("edge-inspector")?.hidden).toBe(false);
    expect(doc.querySelectorAll("[data-edge-type-option]")).toHaveLength(3);
    expect(doc.activeElement?.getAttribute("data-edge-group")).toBeTruthy();
    dom.window.close();
  });

  it("animates drawing, port arrival and node entrance, and stops under reduced motion", async () => {
    const { dom } = renderCanvas();
    const { window } = dom;
    await wait();
    const doc = window.document;
    const rows = doc.querySelectorAll<HTMLButtonElement>(".palette-row");
    rows[0].click();
    rows[1].click();
    // New nodes enter with a short fade/scale animation class.
    expect(doc.querySelectorAll(".node.node-enter").length).toBeGreaterThan(0);
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" }));
    clickCard(window, 0);
    clickCard(window, 1);
    expect(doc.querySelector(".edge-line")?.getAttribute("class")).toContain("edge-draw");
    expect(doc.querySelector(".node-port.flash")).toBeTruthy();
    expect(CANVAS_PAGE).toContain("@keyframes edge-draw");
    expect(CANVAS_PAGE).toContain("@keyframes node-enter");
    expect(CANVAS_PAGE).toContain("@keyframes edge-arrive");
    const reduced = CANVAS_PAGE.slice(CANVAS_PAGE.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toContain(".edge-draw");
    expect(reduced).toContain(".edge-particles");
    expect(reduced).toContain(".node-enter");
    expect(reduced).toContain(".node-port.flash");
    expect(reduced).toContain("animation: none !important");
    dom.window.close();
  });
});

describe("node name and type", () => {
  it("trims and limits the name to 80 characters, rejects empty, and saves it", async () => {
    const { dom, calls } = renderCanvas();
    const { window } = dom;
    await wait();
    const doc = window.document;
    doc.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    clickCard(window, 0);
    const input = doc.getElementById("node-name") as HTMLInputElement;
    expect(input.getAttribute("maxlength")).toBe("80");

    input.value = "  Auth Service  ";
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
    expect(doc.querySelector(".node-title")?.textContent).toBe("Auth Service");
    expect(doc.getElementById("layers")?.textContent).toContain("Auth Service");
    input.dispatchEvent(new window.Event("change", { bubbles: true }));
    expect(input.value).toBe("Auth Service");

    input.value = "   ";
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(doc.querySelector(".node-title")?.textContent).toBe("Auth Service");
    input.dispatchEvent(new window.Event("blur", { bubbles: true }));
    expect(input.value).toBe("Auth Service");
    expect(input.hasAttribute("aria-invalid")).toBe(false);

    const long = "x".repeat(90);
    input.value = long;
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
    expect(input.value).toHaveLength(80);
    expect(doc.querySelector(".node-title")?.textContent).toHaveLength(80);
    save(window);
    await wait(80);
    const sent = savedState(calls);
    expect(sent.nodes[0]?.name).toHaveLength(80);
    dom.window.close();
  });

  it("changes the node type from an 8-option list, shows the Turkish badge, and saves allowed kinds", async () => {
    const { dom, calls } = renderCanvas();
    const { window } = dom;
    await wait();
    const doc = window.document;
    doc.querySelectorAll<HTMLButtonElement>(".palette-row")[0].click();
    clickCard(window, 0);
    const select = doc.getElementById("node-kind") as HTMLSelectElement;
    const options = [...select.options].map((option) => [option.value, option.textContent]);
    expect(options).toEqual([
      ["service", "Servis"],
      ["database", "Veritabanı"],
      ["queue", "Kuyruk"],
      ["gateway", "Ağ geçidi"],
      ["worker", "İşçi"],
      ["cache", "Önbellek"],
      ["client", "İstemci"],
      ["other", "Diğer"],
    ]);
    expect(doc.querySelector(".node-kind")?.textContent).toBe("Servis");

    const cases: Array<[string, string, string, string | undefined]> = [
      ["gateway", "Ağ geçidi", "service", "gateway"],
      ["worker", "İşçi", "service", "worker"],
      ["cache", "Önbellek", "database", "cache"],
      ["client", "İstemci", "ui", undefined],
      ["other", "Diğer", "external", undefined],
      ["queue", "Kuyruk", "queue", undefined],
      ["database", "Veritabanı", "database", undefined],
      ["service", "Servis", "service", undefined],
    ];
    for (const [value, label, kind, role] of cases) {
      select.value = value;
      select.dispatchEvent(new window.Event("change", { bubbles: true }));
      expect(doc.querySelector(".node-kind")?.textContent, value).toBe(label);
      save(window);
      await wait(70);
      const saved = savedState(calls);
      const node = saved.nodes[0];
      expect(node?.kind, value).toBe(kind);
      expect(node?.props.role, value).toBe(role);
      const parsed = parseStateReport(saved);
      expect(parsed.success, value).toBe(true);
    }
    dom.window.close();
  });
});

describe("polish", () => {
  it("keeps template badges as small pills and simplifies the sign-in logo", () => {
    expect(WORKSPACES_PAGE).toContain(".template-card > .badge { align-self: flex-start;");
    expect(WORKSPACES_PAGE).toContain('class="card template-card"');
    expect(AUTH_PAGE).toContain(".auth-top .brand .logo");
    expect(AUTH_PAGE).toContain("width: 10px; height: 10px; border-radius: 50%;");
    expect(CANVAS_PAGE).not.toContain(".edge-draw { animation: none");
  });
});
