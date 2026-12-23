import type { ArchEdge, ArchNode, ArchState } from "./state";

/**
 * Two-way sync between the hand-drawn canvas and the architecture the code
 * actually has (the state a repository scan produces).
 *
 * The code side is the source of truth for *structure*: a scan can add nodes
 * and edges to the canvas and refresh the props of a node the two sides share.
 * It never deletes: a node that exists only on the canvas stays, because the
 * user drew it on purpose. Everything here is a pure comparison of the two
 * states — no thresholds, no constant lists, no hidden defaults.
 *
 * Layout keys (`x`, `y` in `props`) belong to the canvas only, so a differing
 * position is not drift and a scan never moves a card.
 */

export type DriftKind = "node" | "edge";

export interface DriftEntry {
  kind: DriftKind;
  /** Id on the side the entry describes (canvas id or code id). */
  id: string;
  /** Human readable label: node name, or "from → to (protocol)". */
  label: string;
  /** Why the entry is in the "changed" bucket. */
  detail?: string;
}

export interface DriftReport {
  /** Drawn on the canvas, absent from the code. */
  onlyCanvas: DriftEntry[];
  /** Present in the code, absent from the canvas. */
  onlyCode: DriftEntry[];
  /** Present on both sides with a different kind or props. */
  changed: DriftEntry[];
  counts: {
    total: number;
    onlyCanvas: number;
    onlyCode: number;
    changed: number;
  };
}

export interface CodeApplyResult {
  /** Canvas state with the code's structure folded in; canvas-only stays. */
  state: ArchState;
  addedNodes: string[];
  updatedNodes: string[];
  addedEdges: string[];
  /** Canvas ids the scan did not find in the code; kept untouched. */
  keptCanvasOnly: string[];
}

const LAYOUT_KEYS = new Set(["x", "y"]);

function nameKey(value: string): string {
  return value.trim().toLowerCase();
}

function nodeKey(node: ArchNode): string {
  return `${node.kind}:${nameKey(node.name)}`;
}

function comparableProps(props: Record<string, string | number | boolean>): Array<[string, string | number | boolean]> {
  return Object.entries(props)
    .filter(([key]) => !LAYOUT_KEYS.has(key))
    .sort(([a], [b]) => a.localeCompare(b));
}

function sameProps(a: ArchNode, b: ArchNode): boolean {
  return JSON.stringify(comparableProps(a.props)) === JSON.stringify(comparableProps(b.props));
}

/**
 * Pairs code nodes with canvas nodes: the same id first, then the same
 * kind + name. Name pairing is what makes a scan recognisable on a canvas the
 * user drew by hand, where ids differ.
 */
function pairNodes(
  canvas: ArchState,
  code: ArchState,
): { pairs: Map<string, ArchNode>; usedCanvas: Set<string> } {
  const byId = new Map(canvas.nodes.map((node) => [node.id, node]));
  const byKey = new Map<string, ArchNode[]>();
  for (const node of canvas.nodes) {
    const key = nodeKey(node);
    const list = byKey.get(key) ?? [];
    list.push(node);
    byKey.set(key, list);
  }

  const pairs = new Map<string, ArchNode>();
  const usedCanvas = new Set<string>();
  for (const node of code.nodes) {
    const hit = byId.get(node.id);
    if (hit && !usedCanvas.has(hit.id)) {
      pairs.set(node.id, hit);
      usedCanvas.add(hit.id);
    }
  }
  for (const node of code.nodes) {
    if (pairs.has(node.id)) continue;
    const hit = (byKey.get(nodeKey(node)) ?? []).find((candidate) => !usedCanvas.has(candidate.id));
    if (hit) {
      pairs.set(node.id, hit);
      usedCanvas.add(hit.id);
    }
  }
  return { pairs, usedCanvas };
}

/** A readable endpoint name: the canvas card first, then the code node. */
function endpointLabel(canvas: ArchState, code: ArchState, id: string): string {
  return (
    canvas.nodes.find((node) => node.id === id)?.name ??
    code.nodes.find((node) => node.id === id)?.name ??
    id
  );
}

export function compareCanvasWithCode(canvas: ArchState, code: ArchState): DriftReport {
  const { pairs, usedCanvas } = pairNodes(canvas, code);

  const onlyCanvas: DriftEntry[] = [];
  const onlyCode: DriftEntry[] = [];
  const changed: DriftEntry[] = [];

  for (const node of canvas.nodes) {
    if (usedCanvas.has(node.id)) continue;
    onlyCanvas.push({ kind: "node", id: node.id, label: node.name });
  }
  for (const node of code.nodes) {
    const canvasNode = pairs.get(node.id);
    if (!canvasNode) {
      onlyCode.push({ kind: "node", id: node.id, label: node.name });
      continue;
    }
    const kindDiffers = canvasNode.kind !== node.kind;
    const propsDiffer = !sameProps(canvasNode, node);
    if (kindDiffers || propsDiffer) {
      changed.push({
        kind: "node",
        id: canvasNode.id,
        label: canvasNode.name,
        detail: kindDiffers ? `kind ${canvasNode.kind} → ${node.kind}` : "props differ",
      });
    }
  }

  // Edges are compared on their resolved endpoints: a code edge between two
  // paired nodes must exist between the same two canvas cards.
  const canvasEdges = new Map<string, ArchEdge>();
  for (const edge of canvas.edges) {
    canvasEdges.set(`${edge.from}->${edge.to}`, edge);
  }
  const codeToCanvas = new Map<string, string>();
  for (const [codeId, canvasNode] of pairs) codeToCanvas.set(codeId, canvasNode.id);
  const resolve = (id: string): string => codeToCanvas.get(id) ?? id;

  const matchedCanvasEdges = new Set<string>();
  for (const edge of code.edges) {
    const from = resolve(edge.from);
    const to = resolve(edge.to);
    const key = `${from}->${to}`;
    const canvasEdge = canvasEdges.get(key);
    if (!canvasEdge) {
      onlyCode.push({
        kind: "edge",
        id: edge.id,
        label: `${endpointLabel(canvas, code, to)} ← ${endpointLabel(canvas, code, from)} (${edge.protocol})`,
      });
      continue;
    }
    matchedCanvasEdges.add(key);
    if (canvasEdge.protocol !== edge.protocol) {
      changed.push({
        kind: "edge",
        id: canvasEdge.id,
        label: `${endpointLabel(canvas, code, to)} ← ${endpointLabel(canvas, code, from)}`,
        detail: `protocol ${canvasEdge.protocol} → ${edge.protocol}`,
      });
    }
  }
  for (const [key, edge] of canvasEdges) {
    if (matchedCanvasEdges.has(key)) continue;
    onlyCanvas.push({
      kind: "edge",
      id: edge.id,
      label: `${endpointLabel(canvas, code, edge.to)} ← ${endpointLabel(canvas, code, edge.from)} (${edge.protocol})`,
    });
  }
  return {
    onlyCanvas,
    onlyCode,
    changed,
    counts: {
      onlyCanvas: onlyCanvas.length,
      onlyCode: onlyCode.length,
      changed: changed.length,
      total: onlyCanvas.length + onlyCode.length + changed.length,
    },
  };
}

/**
 * Folds the code's nodes and edges into the canvas state.
 *
 * Shared nodes keep their canvas id, name and position; their props take the
 * code's non-layout values. New nodes get a free slot to the right of the
 * existing cards. Edges the canvas already has are not duplicated, and nothing
 * the canvas has is removed.
 */
export function applyCodeToCanvas(canvas: ArchState, code: ArchState): CodeApplyResult {
  const { pairs, usedCanvas } = pairNodes(canvas, code);
  const addedNodes: string[] = [];
  const updatedNodes: string[] = [];
  const addedEdges: string[] = [];

  const nodes = canvas.nodes.map((node) => ({ ...node, props: { ...node.props } }));
  const ids = new Set(nodes.map((node) => node.id));
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const codeToCanvas = new Map<string, string>();
  for (const [codeId, canvasNode] of pairs) codeToCanvas.set(codeId, canvasNode.id);

  const numeric = (value: unknown, fallback: number): number => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  let nextX = 40;
  let nextY = 40;
  for (const node of nodes) {
    nextX = Math.max(nextX, numeric(node.props.x, 0) + 260);
    nextY = Math.max(nextY, numeric(node.props.y, 0) + 160);
  }
  let slot = 0;

  for (const node of code.nodes) {
    const canvasNode = pairs.get(node.id);
    if (canvasNode) {
      const target = byId.get(canvasNode.id);
      if (!target) continue;
      const merged: Record<string, string | number | boolean> = { ...target.props };
      for (const [key, value] of Object.entries(node.props)) {
        if (LAYOUT_KEYS.has(key)) continue;
        merged[key] = value;
      }
      const before = JSON.stringify(comparableProps(target.props));
      const after = JSON.stringify(comparableProps(merged));
      target.props = merged;
      if (before !== after) updatedNodes.push(target.id);
      continue;
    }

    const base = node.id && !ids.has(node.id) ? node.id : `${node.id || "node"}-code`;
    let id = base;
    let counter = 2;
    while (ids.has(id)) id = `${base}-${counter++}`;
    ids.add(id);
    codeToCanvas.set(node.id, id);
    const x = 40 + (slot % 3) * 260;
    const y = nextY + Math.floor(slot / 3) * 140;
    slot += 1;
    const created: ArchNode = {
      id,
      kind: node.kind,
      name: node.name,
      props: { ...node.props, x, y },
    };
    nodes.push(created);
    byId.set(id, created);
    addedNodes.push(id);
  }

  const edges = canvas.edges.map((edge) => ({ ...edge }));
  const edgeIds = new Set(edges.map((edge) => edge.id));
  const edgeKeys = new Set(edges.map((edge) => `${edge.from}->${edge.to}`));
  const resolve = (id: string): string => codeToCanvas.get(id) ?? id;

  for (const edge of code.edges) {
    const from = resolve(edge.from);
    const to = resolve(edge.to);
    if (from === to) continue;
    if (!ids.has(from) || !ids.has(to)) continue;
    const key = `${from}->${to}`;
    if (edgeKeys.has(key)) continue;
    const base = `edge-${from}-${to}`;
    let id = base;
    let counter = 2;
    while (edgeIds.has(id)) id = `${base}-${counter++}`;
    edgeIds.add(id);
    edgeKeys.add(key);
    edges.push({ id, from, to, protocol: edge.protocol });
    addedEdges.push(id);
  }

  const keptCanvasOnly = canvas.nodes.filter((node) => !usedCanvas.has(node.id)).map((node) => node.id);

  return {
    state: {
      version: canvas.version,
      nodes,
      edges,
      // Entities and decisions stay canvas-owned: a scan's models carry ids the
      // canvas does not know, and quietly rewriting them is not a "sync".
      decisions: canvas.decisions,
      entities: canvas.entities,
    },
    addedNodes,
    updatedNodes,
    addedEdges,
    keptCanvasOnly,
  };
}
