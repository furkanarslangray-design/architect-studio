import { describe, expect, it } from "vitest";
import { validateState } from "../src/diff";
import type { ArchState } from "../src/state";
import { applyCodeToCanvas, compareCanvasWithCode } from "../src/sync";

function canvasState(): ArchState {
  return {
    version: 1,
    nodes: [
      { id: "n-api", kind: "service", name: "Order API", props: { x: 40, y: 40, runtime: "node" } },
      { id: "n-ui", kind: "ui", name: "Storefront", props: { x: 320, y: 40 } },
    ],
    edges: [{ id: "e-ui-api", from: "n-ui", to: "n-api", protocol: "http" }],
    decisions: [],
    entities: [],
  };
}

function codeState(): ArchState {
  return {
    version: 1,
    nodes: [
      { id: "order-api-svc", kind: "service", name: "Order API", props: { detected: "package", runtime: "node" } },
      { id: "orders-db-database", kind: "database", name: "Orders DB", props: { detected: "compose" } },
    ],
    edges: [{ id: "edge-order-api-svc-orders-db-database", from: "order-api-svc", to: "orders-db-database", protocol: "sql" }],
    decisions: [],
    entities: [],
  };
}

describe("canvas ↔ code sync", () => {
  it("splits the drift into only-canvas, only-code and changed", () => {
    const report = compareCanvasWithCode(canvasState(), codeState());

    // The hand-drawn Storefront and its edge are canvas-only; the scan knows
    // neither, so both sides of the gap are listed.
    expect(report.onlyCanvas.map((entry) => `${entry.kind}:${entry.label}`)).toEqual([
      "node:Storefront",
      "edge:Order API ← Storefront (http)",
    ]);
    expect(report.onlyCode.map((entry) => `${entry.kind}:${entry.label}`)).toEqual([
      "node:Orders DB",
      "edge:Orders DB ← Order API (sql)",
    ]);
    // Same kind and name, so the node is shared; the props come from the code.
    expect(report.changed.map((entry) => entry.label)).toEqual(["Order API"]);
    expect(report.counts).toEqual({ onlyCanvas: 2, onlyCode: 2, changed: 1, total: 5 });
  });

  it("pairs a node by name when the ids differ, so a rename is not two drift items", () => {
    const canvas = canvasState();
    const code = codeState();
    code.nodes = code.nodes.filter((node) => node.name !== "Orders DB");
    code.edges = [];

    const report = compareCanvasWithCode(canvas, code);
    expect(report.onlyCode).toEqual([]);
    // Storefront plus its hand-drawn edge stay canvas-only.
    expect(report.onlyCanvas.map((entry) => entry.kind)).toEqual(["node", "edge"]);
    expect(report.changed.map((entry) => entry.label)).toEqual(["Order API"]);
  });

  it("does not report a moved card as drift", () => {
    const canvas = canvasState();
    const code = codeState();
    code.nodes = [{ id: "n-api", kind: "service", name: "Order API", props: { runtime: "node" } }];
    code.edges = [];

    const report = compareCanvasWithCode(canvas, code);
    expect(report.changed).toEqual([]);
    // Only the canvas-only Storefront and its edge are left.
    expect(report.counts).toEqual({ onlyCanvas: 2, onlyCode: 0, changed: 0, total: 2 });
  });

  it("reports a protocol change on an edge the two sides share", () => {
    const canvas = canvasState();
    const code: ArchState = {
      version: 1,
      nodes: [
        { id: "order-api-svc", kind: "service", name: "Order API", props: { runtime: "node" } },
        { id: "storefront-ui", kind: "ui", name: "Storefront", props: {} },
      ],
      edges: [{ id: "e", from: "storefront-ui", to: "order-api-svc", protocol: "grpc" }],
      decisions: [],
      entities: [],
    };

    const report = compareCanvasWithCode(canvas, code);
    expect(report.changed.map((entry) => `${entry.kind}:${entry.detail}`)).toEqual([
      "edge:protocol http → grpc",
    ]);
  });

  it("folds the code into the canvas without deleting a hand-drawn node", () => {
    const canvas = canvasState();
    const result = applyCodeToCanvas(canvas, codeState());

    const names = result.state.nodes.map((node) => node.name).sort();
    expect(names).toEqual(["Order API", "Orders DB", "Storefront"]);
    expect(result.keptCanvasOnly).toEqual(["n-ui"]);
    expect(result.addedNodes).toHaveLength(1);
    expect(result.updatedNodes).toEqual(["n-api"]);
    expect(result.addedEdges).toHaveLength(1);

    const api = result.state.nodes.find((node) => node.name === "Order API")!;
    // The canvas id, position and the runtime prop survive; the scan's props land on top.
    expect(api.id).toBe("n-api");
    expect(api.props.x).toBe(40);
    expect(api.props.y).toBe(40);
    expect(api.props.runtime).toBe("node");
    expect(api.props.detected).toBe("package");

    const database = result.state.nodes.find((node) => node.name === "Orders DB")!;
    expect(Number.isFinite(Number(database.props.x))).toBe(true);
    expect(Number.isFinite(Number(database.props.y))).toBe(true);

    expect(validateState(result.state)).toEqual([]);
  });

  it("is a no-op for a canvas that already matches the code", () => {
    const canvas = canvasState();
    const first = applyCodeToCanvas(canvas, codeState());
    const second = applyCodeToCanvas(first.state, codeState());

    expect(second.addedNodes).toEqual([]);
    expect(second.updatedNodes).toEqual([]);
    expect(second.addedEdges).toEqual([]);
    expect(compareCanvasWithCode(first.state, codeState()).onlyCode).toEqual([]);
  });
});
