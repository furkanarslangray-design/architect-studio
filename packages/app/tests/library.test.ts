import { JSDOM, VirtualConsole } from "jsdom";

import { describe, expect, it } from "vitest";

import { renderCanvasPage } from "../src/canvas-page";
import {
  KIND_LABELS,
  LIBRARY_CARDS,
  LIBRARY_FILTERS,
  NODE_TARGETS,
  PATTERN_SEEDS,
  canvasLinkFor,
  filterCards,
  findCard,
  matchesFilter,
  matchesQuery,
} from "../src/library";
import { WORKSPACES_PAGE } from "../src/workspaces-page";

const wait = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms));

/** Renders the guest canvas (no API calls) at the given URL. */
function renderGuestCanvas(path: string) {
  const errors: string[] = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (error) => errors.push(String(error)));
  const dom = new JSDOM(renderCanvasPage("tr", { guest: true }), {
    url: `http://127.0.0.1${path}`,
    runScripts: "dangerously",
    virtualConsole,
    beforeParse(window) {
      (window as unknown as { fetch: unknown }).fetch = () => Promise.reject(new Error("guest canvas makes no requests"));
    },
  });
  return { dom, errors };
}

/** Renders /workspace with a stubbed API and returns the DOM plus script errors. */
function renderWorkspacePage() {
  const errors: string[] = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (error) => errors.push(String(error)));
  const dom = new JSDOM(WORKSPACES_PAGE, {
    url: "http://127.0.0.1/workspace",
    runScripts: "dangerously",
    virtualConsole,
    beforeParse(window) {
      (window as unknown as { fetch: unknown }).fetch = (url: string) => {
        const body = String(url).includes("/api/me")
          ? { user: { id: "u1", plan: "free", authenticated: true }, csrfToken: "csrf" }
          : { workspaces: [], mode: "file" };
        return Promise.resolve({
          ok: true,
          status: 200,
          headers: { get: () => null },
          json: () => Promise.resolve(body),
        });
      };
    },
  });
  return { dom, errors };
}

function visibleLibraryCards(window: JSDOM["window"]): HTMLElement[] {
  return [...window.document.querySelectorAll<HTMLElement>(".library-card")].filter((card) => !card.hidden);
}

describe("library data", () => {
  it("has at least 24 complete, unique cards", () => {
    expect(LIBRARY_CARDS.length).toBeGreaterThanOrEqual(24);
    expect(LIBRARY_CARDS.length).toBeLessThanOrEqual(30);
    const slugs = LIBRARY_CARDS.map((card) => card.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    const kinds = Object.keys(KIND_LABELS);
    for (const card of LIBRARY_CARDS) {
      expect(card.slug, "slug").toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(kinds, card.slug).toContain(card.kind);
      expect(card.name.trim().length, `${card.slug} name`).toBeGreaterThan(1);
      expect(card.summary.trim().length, `${card.slug} summary`).toBeGreaterThan(10);
      expect(card.summary, `${card.slug} one sentence`).not.toContain("\n");
      expect(card.tags.length, `${card.slug} tags`).toBeGreaterThanOrEqual(2);
      expect(card.tags.length, `${card.slug} tags`).toBeLessThanOrEqual(3);
      for (const tag of card.tags) expect(tag.trim().length, `${card.slug} tag`).toBeGreaterThan(0);
      expect(card.details, `${card.slug} details`).toHaveLength(3);
      for (const line of card.details) expect(line.trim().length, `${card.slug} detail`).toBeGreaterThan(5);
      if (card.kind === "pattern") {
        expect(card.pattern, `${card.slug} pattern key`).toBeTruthy();
        expect(PATTERN_SEEDS[card.pattern ?? ""], `${card.slug} seed`).toBeDefined();
      } else {
        expect(NODE_TARGETS[card.slug], `${card.slug} add target`).toBeTruthy();
      }
    }
  });

  it("covers every requested pattern, technology and data/client card", () => {
    for (const slug of [
      "monolith",
      "microservices",
      "event-driven",
      "cqrs",
      "serverless",
      "modular-monolith",
      "layered",
      "hexagonal",
      "event-sourcing",
      "saga",
      "bff",
      "api-gateway",
      "postgresql",
      "redis",
      "message-queue",
      "background-worker",
      "web-frontend",
      "object-storage",
      "search",
      "observability",
      "identity-provider",
      "cdn",
      "container-orchestration",
      "mobile-client",
      "reporting",
      "data-warehouse",
    ]) {
      expect(findCard(slug), slug).toBeDefined();
    }
    expect(LIBRARY_CARDS.filter((card) => card.kind === "pattern")).toHaveLength(11);
    expect(findCard("mobile-client")?.kind).toBe("client");
    expect(findCard("reporting")?.kind).toBe("data");
    expect(findCard("data-warehouse")?.kind).toBe("data");
  });

  it("keeps every pattern seed valid and includes the legacy keys", () => {
    for (const key of ["queue", "cache", "worker", "monolith", "microservices", "bff"]) {
      expect(PATTERN_SEEDS[key], key).toBeDefined();
    }
    const kinds = ["service", "database", "queue", "external", "ui"];
    const roles = ["gateway", "worker", "cache"];
    for (const [key, seed] of Object.entries(PATTERN_SEEDS)) {
      expect(seed.nodes.length, `${key} nodes`).toBeGreaterThan(1);
      expect(seed.edges.length, `${key} edges`).toBeGreaterThan(0);
      for (const node of seed.nodes) {
        expect(kinds, `${key} node kind`).toContain(node.kind);
        expect(node.name.trim().length, `${key} node name`).toBeGreaterThan(0);
        if (node.role) expect(roles, `${key} role`).toContain(node.role);
      }
      for (const edge of seed.edges) {
        expect(seed.nodes[edge.from], `${key} edge.from`).toBeDefined();
        expect(seed.nodes[edge.to], `${key} edge.to`).toBeDefined();
        expect(edge.protocol.trim().length, `${key} protocol`).toBeGreaterThan(0);
      }
    }
    for (const card of LIBRARY_CARDS.filter((item) => item.kind === "pattern")) {
      expect(PATTERN_SEEDS[card.pattern ?? ""], `${card.slug} seed`).toBeDefined();
    }
  });
});

describe("library search and filters", () => {
  it("filters by kind: all, patterns, technologies, data + client", () => {
    expect(LIBRARY_FILTERS.map((filter) => filter.label)).toEqual(["Tümü", "Desenler", "Teknoloji", "Veri"]);
    expect(filterCards(LIBRARY_CARDS)).toHaveLength(LIBRARY_CARDS.length);
    expect(filterCards(LIBRARY_CARDS, { filter: "pattern" })).toHaveLength(11);
    expect(filterCards(LIBRARY_CARDS, { filter: "technology" })).toHaveLength(12);
    const data = filterCards(LIBRARY_CARDS, { filter: "data" });
    expect(data.map((card) => card.slug).sort()).toEqual(["data-warehouse", "mobile-client", "reporting"]);
    expect(matchesFilter(findCard("mobile-client")!, "data")).toBe(true);
    expect(matchesFilter(findCard("postgresql")!, "pattern")).toBe(false);
  });

  it("searches name, tags and summary", () => {
    expect(filterCards(LIBRARY_CARDS, { query: "redis" }).map((card) => card.slug)).toEqual(["redis"]);
    expect(filterCards(LIBRARY_CARDS, { query: "kuyruk" }).map((card) => card.slug)).toEqual(
      expect.arrayContaining(["message-queue", "background-worker"]),
    );
    expect(matchesQuery(findCard("saga")!, "telafi")).toBe(true); // tag
    expect(matchesQuery(findCard("cdn")!, "uç noktalardan")).toBe(true); // summary
    expect(filterCards(LIBRARY_CARDS, { query: "olmayan-kelime-xyz" })).toEqual([]);
    expect(filterCards(LIBRARY_CARDS, { filter: "pattern", query: "mikroservis" }).map((card) => card.slug)).toEqual([
      "microservices",
    ]);
  });

  it("builds canvas links: pattern skeleton for patterns, single node otherwise", () => {
    expect(canvasLinkFor(findCard("monolith")!)).toBe("/canvas?pattern=monolith");
    expect(canvasLinkFor(findCard("postgresql")!)).toBe("/canvas?add=database&name=PostgreSQL");
    expect(canvasLinkFor(findCard("api-gateway")!)).toBe("/canvas?add=gateway&name=API%20Gateway");
    expect(canvasLinkFor(findCard("mobile-client")!)).toBe("/canvas?add=ui&name=Mobil%20istemci");
  });
});

describe("/workspace library section", () => {
  it("renders filters, count and every card from the library data", () => {
    expect(WORKSPACES_PAGE).toContain('id="library-tabs"');
    expect(WORKSPACES_PAGE).toContain("Tümü");
    expect(WORKSPACES_PAGE).toContain("Desenler");
    expect(WORKSPACES_PAGE).toContain("Teknoloji");
    expect(WORKSPACES_PAGE).toContain("Veri");
    expect(WORKSPACES_PAGE).toContain(`id="library-count"`);
    expect(WORKSPACES_PAGE).toContain(`${LIBRARY_CARDS.length} kart`);
    for (const card of LIBRARY_CARDS) {
      expect(WORKSPACES_PAGE, card.slug).toContain(`data-slug="${card.slug}"`);
    }
    expect(WORKSPACES_PAGE).toContain('id="library-empty"');
    expect(WORKSPACES_PAGE).toContain('id="library-dialog-details"');
  });

  it("filters, searches, shows the empty state and clears it", async () => {
    const { dom, errors } = renderWorkspacePage();
    const window = dom.window;
    await wait();
    const doc = window.document;
    expect(errors).toEqual([]);

    expect(doc.getElementById("library-count")?.textContent).toBe(`${LIBRARY_CARDS.length} kart`);
    expect(visibleLibraryCards(window)).toHaveLength(LIBRARY_CARDS.length);

    const tab = (filter: string) => doc.querySelector<HTMLButtonElement>(`[data-library-filter="${filter}"]`)!;
    tab("technology").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
    expect(visibleLibraryCards(window)).toHaveLength(12);
    expect(doc.getElementById("library-count")?.textContent).toBe("12 kart");
    expect(tab("technology").getAttribute("aria-pressed")).toBe("true");
    expect(tab("all").getAttribute("aria-pressed")).toBe("false");

    tab("data").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
    expect(visibleLibraryCards(window).map((card) => card.getAttribute("data-slug")).sort()).toEqual([
      "data-warehouse",
      "mobile-client",
      "reporting",
    ]);

    tab("pattern").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
    expect(visibleLibraryCards(window)).toHaveLength(11);

    tab("all").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
    const search = doc.getElementById("library-filter") as HTMLInputElement;
    search.value = "redis";
    search.dispatchEvent(new window.Event("input", { bubbles: true }));
    expect(visibleLibraryCards(window).map((card) => card.getAttribute("data-slug"))).toEqual(["redis"]);
    expect(doc.getElementById("library-count")?.textContent).toBe("1 kart");

    search.value = "olmayan-kelime-xyz";
    search.dispatchEvent(new window.Event("input", { bubbles: true }));
    expect(visibleLibraryCards(window)).toHaveLength(0);
    expect(doc.getElementById("library-empty")?.hidden).toBe(false);
    expect(doc.getElementById("library-grid")?.hidden).toBe(true);
    expect(doc.getElementById("library-count")?.textContent).toBe("0 kart");

    doc.getElementById("library-clear")?.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
    expect(visibleLibraryCards(window)).toHaveLength(LIBRARY_CARDS.length);
    expect(search.value).toBe("");
    expect(doc.getElementById("library-empty")?.hidden).toBe(true);
    expect(tab("all").getAttribute("aria-pressed")).toBe("true");
  });

  it("opens the detail dialog with summary, three details and the right canvas link", async () => {
    const { dom, errors } = renderWorkspacePage();
    const window = dom.window;
    await wait();
    const doc = window.document;
    expect(errors).toEqual([]);

    const openFor = (slug: string) =>
      doc
        .querySelector<HTMLButtonElement>(`.library-open[data-slug="${slug}"]`)!
        .dispatchEvent(new window.MouseEvent("click", { bubbles: true }));

    openFor("postgresql");
    expect(doc.getElementById("library-dialog")?.hidden).toBe(false);
    expect(doc.getElementById("library-dialog-kind")?.textContent).toBe("teknoloji");
    expect(doc.getElementById("library-dialog-title")?.textContent).toBe("PostgreSQL");
    expect(doc.getElementById("library-dialog-text")?.textContent).toBe(findCard("postgresql")?.summary);
    expect(doc.querySelectorAll("#library-dialog-details li")).toHaveLength(3);
    expect(doc.getElementById("library-add")?.getAttribute("href")).toBe("/canvas?add=database&name=PostgreSQL");

    doc.getElementById("library-close")?.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
    expect(doc.getElementById("library-dialog")?.hidden).toBe(true);

    openFor("monolith");
    expect(doc.getElementById("library-dialog-kind")?.textContent).toBe("desen");
    expect(doc.querySelectorAll("#library-dialog-details li")).toHaveLength(3);
    expect(doc.getElementById("library-add")?.getAttribute("href")).toBe("/canvas?pattern=monolith");

    openFor("mobile-client");
    expect(doc.getElementById("library-dialog-kind")?.textContent).toBe("istemci");
    expect(doc.getElementById("library-add")?.getAttribute("href")).toBe("/canvas?add=ui&name=Mobil%20istemci");
  });
});

describe("/canvas pattern skeletons", () => {
  it("seeds nodes and edges for every pattern card", async () => {
    const patternCards = LIBRARY_CARDS.filter((card) => card.kind === "pattern");
    expect(patternCards).toHaveLength(11);
    for (const card of patternCards) {
      const seed = PATTERN_SEEDS[card.pattern ?? ""];
      const { dom, errors } = renderGuestCanvas(`/canvas?pattern=${encodeURIComponent(card.pattern ?? "")}`);
      await wait(10);
      const doc = dom.window.document;
      expect(errors, `${card.slug} errors`).toEqual([]);
      expect(doc.querySelectorAll(".node"), `${card.slug} nodes`).toHaveLength(seed.nodes.length);
      expect(doc.querySelectorAll("polyline[data-edge]"), `${card.slug} edges`).toHaveLength(seed.edges.length);
      const titles = [...doc.querySelectorAll(".node-title")].map((node) => node.textContent);
      expect(titles.sort(), `${card.slug} titles`).toEqual(seed.nodes.map((node) => node.name).sort());
    }
  }, 30_000);

  it("keeps the legacy queue, cache and worker skeletons", async () => {
    for (const key of ["queue", "cache", "worker"]) {
      const { dom, errors } = renderGuestCanvas(`/canvas?pattern=${key}`);
      await wait(10);
      expect(errors, `${key} errors`).toEqual([]);
      expect(dom.window.document.querySelectorAll(".node"), key).toHaveLength(PATTERN_SEEDS[key].nodes.length);
      expect(dom.window.document.querySelectorAll("polyline[data-edge]"), key).toHaveLength(PATTERN_SEEDS[key].edges.length);
    }
  });

  it("opens an empty canvas for an unknown pattern without an error", async () => {
    const { dom, errors } = renderGuestCanvas("/canvas?pattern=bilinmeyen-desen");
    await wait(20);
    const doc = dom.window.document;
    expect(errors).toEqual([]);
    expect(doc.querySelectorAll(".node")).toHaveLength(0);
    expect(doc.querySelectorAll("polyline[data-edge]")).toHaveLength(0);
    expect(doc.getElementById("empty")?.hidden).toBe(false);
  });

  it("keeps the single-node add link working", async () => {
    const { dom, errors } = renderGuestCanvas("/canvas?add=gateway&name=API%20Gateway");
    await wait(20);
    const doc = dom.window.document;
    expect(errors).toEqual([]);
    expect(doc.querySelectorAll(".node")).toHaveLength(1);
    expect(doc.querySelector(".node-title")?.textContent).toBe("API Gateway");
    expect(doc.querySelector(".node-kind")?.textContent).toBe("Ağ geçidi");
  });
});
