import { describe, expect, it } from "vitest";

import {
  autoLayout,
  canvasJson,
  canvasToSvg,
  commandSearch,
  exportFileName,
  pushHistory,
  type ToolCommand,
  type ToolState,
} from "../src/canvas-tools";

function sampleState(): ToolState {
  return {
    version: 1,
    nodes: [
      { id: "a", kind: "ui", name: "Web", props: { x: 500, y: 300 } },
      { id: "b", kind: "service", name: "API", props: { x: 20, y: 20 } },
      { id: "c", kind: "database", name: "DB", props: { x: 20, y: 20 } },
    ],
    edges: [
      { id: "e1", from: "a", to: "b", protocol: "http" },
      { id: "e2", from: "b", to: "c", protocol: "sql" },
    ],
    decisions: [],
    entities: [],
  };
}

describe("autoLayout", () => {
  it("places nodes in layers along the edge direction", () => {
    const state = sampleState();
    const laid = autoLayout(state);
    const pos = Object.fromEntries(laid.nodes.map((node) => [node.id, node.props]));
    // a -> b -> c is three layers left to right.
    expect(pos.a?.x).toBeLessThan(pos.b?.x ?? 0);
    expect(pos.b?.x).toBeLessThan(pos.c?.x ?? 0);
    expect(pos.a?.y).toBe(pos.b?.y);
    // The input state is untouched.
    expect(state.nodes[0].props?.x).toBe(500);
    expect(laid.nodes).toHaveLength(3);
    expect(laid.edges).toHaveLength(2);
  });

  it("handles branching, cycles and isolated nodes without dropping them", () => {
    const state: ToolState = {
      version: 1,
      nodes: ["a", "b", "c", "d", "lonely"].map((id) => ({ id, kind: "service", name: id, props: { x: 0, y: 0 } })),
      edges: [
        { id: "e1", from: "a", to: "b" },
        { id: "e2", from: "a", to: "c" },
        { id: "e3", from: "b", to: "d" },
        { id: "e4", from: "c", to: "d" },
        { id: "e5", from: "d", to: "a" },
      ],
    };
    const laid = autoLayout(state);
    expect(laid.nodes).toHaveLength(5);
    const pos = Object.fromEntries(laid.nodes.map((node) => [node.id, node.props]));
    expect(pos.b?.x).toBeGreaterThan(pos.a?.x ?? 0);
    expect(pos.c?.x).toBeGreaterThan(pos.a?.x ?? 0);
    expect(pos.d?.x).toBeGreaterThan(pos.b?.x ?? 0);
    // Every node ends up with numeric coordinates.
    for (const node of laid.nodes) {
      expect(Number.isFinite(node.props?.x)).toBe(true);
      expect(Number.isFinite(node.props?.y)).toBe(true);
    }
  });
});

describe("export serialization", () => {
  it("builds a safe file name with the project slug and date", () => {
    expect(exportFileName("Sipariş API'si", "2026-12-27", "png")).toBe("siparis-api-si-2026-12-27.png");
    expect(exportFileName("  Çok   Boşluk  ", "2026-12-27", ".SVG")).toBe("cok-bosluk-2026-12-27.svg");
    expect(exportFileName("", new Date("2026-01-02T03:04:05Z"), "json")).toBe("architect-canvas-2026-01-02.json");
  });

  it("writes the canvas state as pretty JSON", () => {
    const state = sampleState();
    const text = canvasJson(state);
    expect(text.endsWith("\n")).toBe(true);
    expect(JSON.parse(text)).toEqual(state);
  });

  it("draws nodes, edges and escaped labels into a standalone SVG", () => {
    const state = sampleState();
    state.nodes[1].name = "API <güvenli>";
    const svg = canvasToSvg(state, "Sipariş");
    expect(svg).toContain("<svg");
    expect(svg).toContain("viewBox=");
    expect(svg).toContain("<line");
    expect(svg).toContain("API &lt;güvenli&gt;");
    expect(svg).toContain("<title>Sipariş</title>");
    expect(svg).toContain("Web");
    expect(svg).toContain("DB");
    // Three node boxes.
    expect((svg.match(/<rect /g) ?? []).length).toBeGreaterThanOrEqual(4);
  });
});

describe("history stack", () => {
  it("keeps the newest 50 snapshots and drops the oldest", () => {
    let stack: string[] = [];
    for (let i = 0; i < 60; i += 1) stack = pushHistory(stack, `s${i}`);
    expect(stack).toHaveLength(50);
    expect(stack[0]).toBe("s10");
    expect(stack[stack.length - 1]).toBe("s59");
    expect(pushHistory(["a"], "b", 1)).toEqual(["b"]);
    expect(pushHistory([], "x", 0)).toEqual(["x"]);
  });
});

describe("command palette search", () => {
  const commands: ToolCommand[] = [
    { id: "library", label: "Kütüphaneyi aç", hint: "desen teknoloji" },
    { id: "layout", label: "Otomatik yerleşim", hint: "düzen hizala" },
    { id: "export-json", label: "Dışa aktar: JSON", hint: "indir veri" },
    { id: "theme", label: "Tema değiştir", hint: "açık koyu" },
  ];

  it("returns every command for an empty query and matches Turkish case", () => {
    expect(commandSearch(commands, "")).toHaveLength(4);
    expect(commandSearch(commands, "  ")).toHaveLength(4);
    expect(commandSearch(commands, "KÜTÜPHANE").map((c) => c.id)).toEqual(["library"]);
    expect(commandSearch(commands, "yerleşim").map((c) => c.id)).toEqual(["layout"]);
  });

  it("requires every word to match and searches hint and id too", () => {
    expect(commandSearch(commands, "dışa json").map((c) => c.id)).toEqual(["export-json"]);
    expect(commandSearch(commands, "açık").map((c) => c.id)).toEqual(["theme"]);
    expect(commandSearch(commands, "yok-böyle")).toEqual([]);
  });
});
