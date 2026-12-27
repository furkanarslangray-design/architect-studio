/**
 * Pure canvas helpers shared by the page script and the unit tests: layered
 * auto layout, export serialization, the undo/redo history stack and command
 * palette search.
 *
 * Every exported function is self-contained (no imports or outer bindings), so
 * `canvas-page.ts` can embed `fn.toString()` into its inline script and both
 * sides run the same code.
 */

export interface ToolNode {
  id: string;
  kind: string;
  name: string;
  props?: { x?: number; y?: number; role?: string; [key: string]: unknown };
}

export interface ToolEdge {
  id: string;
  from: string;
  to: string;
  protocol?: string;
  type?: string;
}

export interface ToolState {
  version: number;
  nodes: ToolNode[];
  edges: ToolEdge[];
  decisions?: unknown[];
  entities?: unknown[];
}

export interface ToolCommand {
  id: string;
  label: string;
  hint?: string;
  keys?: string;
}

/**
 * Layered left-to-right layout: sources at layer 0, every edge pushes its
 * target one layer to the right. Nodes in a cycle go after their neighbours.
 * Returns a new state; input is never changed.
 */
export function autoLayout<T extends { nodes: ToolNode[]; edges: ToolEdge[] }>(state: T): T {
  const NODE_W = 200;
  const NODE_H = 96;
  const GAP_X = 80;
  const GAP_Y = 52;
  const PAD = 24;
  const clone = JSON.parse(JSON.stringify(state)) as T;
  const nodes = clone.nodes || [];
  const edges = clone.edges || [];
  const index: Record<string, number> = {};
  nodes.forEach((node, i) => {
    index[node.id] = i;
  });
  const layer = nodes.map(() => 0);
  const incoming = nodes.map(() => 0);
  edges.forEach((edge) => {
    if (edge.from === edge.to) return;
    if (index[edge.from] === undefined || index[edge.to] === undefined) return;
    incoming[index[edge.to]] += 1;
  });
  const queue: number[] = [];
  nodes.forEach((_node, i) => {
    if (incoming[i] === 0) queue.push(i);
  });
  const seen: Record<number, boolean> = {};
  while (queue.length) {
    const i = queue.shift() as number;
    if (seen[i]) continue;
    seen[i] = true;
    edges.forEach((edge) => {
      if (index[edge.from] !== i) return;
      const j = index[edge.to];
      if (j === undefined || j === i || seen[j]) return;
      if (layer[j] < layer[i] + 1) layer[j] = layer[i] + 1;
      incoming[j] -= 1;
      if (incoming[j] <= 0) queue.push(j);
    });
  }
  nodes.forEach((_node, i) => {
    if (seen[i]) return;
    let max = 0;
    edges.forEach((edge) => {
      if (index[edge.to] === i && index[edge.from] !== undefined && index[edge.from] !== i) {
        max = Math.max(max, layer[index[edge.from]] + 1);
      }
    });
    layer[i] = max;
  });
  const rows: Record<number, number> = {};
  nodes.forEach((node, i) => {
    const l = layer[i];
    const row = rows[l] || 0;
    rows[l] = row + 1;
    node.props = node.props && typeof node.props === "object" ? node.props : {};
    node.props.x = PAD + l * (NODE_W + GAP_X);
    node.props.y = PAD + row * (NODE_H + GAP_Y);
  });
  return clone;
}

/** `proje-adi-2026-12-27.png`: safe slug of the project name plus the day. */
export function exportFileName(projectName: string, date: string | Date, ext: string): string {
  const ascii = String(projectName || "")
    .trim()
    .replace(/ı/g, "i")
    .replace(/İ/g, "i")
    .replace(/ş/g, "s")
    .replace(/Ş/g, "s")
    .replace(/ğ/g, "g")
    .replace(/Ğ/g, "g")
    .replace(/ç/g, "c")
    .replace(/Ç/g, "c")
    .replace(/ö/g, "o")
    .replace(/Ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/Ü/g, "u")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const day =
    date instanceof Date
      ? date.toISOString().slice(0, 10)
      : /^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))
        ? String(date)
        : new Date().toISOString().slice(0, 10);
  const suffix = String(ext || "txt").replace(/^\.+/, "").toLowerCase();
  return `${ascii || "architect-canvas"}-${day}.${suffix}`;
}

/** JSON snapshot written by the "export JSON" action. */
export function canvasJson(state: ToolState): string {
  return `${JSON.stringify(state, null, 2)}\n`;
}

/** Standalone SVG drawing of the canvas; no external font or asset is used. */
export function canvasToSvg(state: ToolState, title?: string): string {
  const nodes = (state && state.nodes) || [];
  const edges = (state && state.edges) || [];
  let maxX = 0;
  let maxY = 0;
  nodes.forEach((node) => {
    maxX = Math.max(maxX, Number(node.props && node.props.x) || 0);
    maxY = Math.max(maxY, Number(node.props && node.props.y) || 0);
  });
  const width = Math.max(480, maxX + 200 + 60);
  const height = Math.max(280, maxY + 96 + 60);
  const esc = (value: unknown) =>
    String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const pos: Record<string, { x: number; y: number }> = {};
  nodes.forEach((node) => {
    pos[node.id] = {
      x: 30 + (Number(node.props && node.props.x) || 0),
      y: 30 + (Number(node.props && node.props.y) || 0),
    };
  });
  const lines = edges
    .map((edge) => {
      const a = pos[edge.from];
      const b = pos[edge.to];
      if (!a || !b || edge.from === edge.to) return "";
      const x1 = a.x + 200;
      const y1 = a.y + 48;
      const x2 = b.x;
      const y2 = b.y + 48;
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#5EEAD4" stroke-width="2" />`;
    })
    .join("");
  const boxes = nodes
    .map((node) => {
      const p = pos[node.id];
      const label = esc(String(node.name || "").slice(0, 26));
      const kind = esc(node.props && node.props.role ? node.props.role : node.kind);
      return (
        `<g><rect x="${p.x}" y="${p.y}" width="200" height="96" rx="16" fill="#10231D" stroke="#1E3D34" />` +
        `<text x="${p.x + 16}" y="${p.y + 40}" fill="#E6F4EF" font-family="Inter, system-ui, sans-serif" font-size="14" font-weight="600">${label}</text>` +
        `<text x="${p.x + 16}" y="${p.y + 64}" fill="#93B4AA" font-family="Inter, system-ui, sans-serif" font-size="11">${kind}</text></g>`
      );
    })
    .join("");
  const heading = title ? `<title>${esc(title)}</title>` : "";
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `${heading}<rect width="${width}" height="${height}" fill="#06120F" />${lines}${boxes}</svg>\n`
  );
}

/** Pushes one snapshot onto a stack, keeping only the newest `limit` entries. */
export function pushHistory(stack: string[], snapshot: string, limit = 50): string[] {
  const max = typeof limit === "number" && limit > 0 ? limit : 50;
  const next = (stack || []).concat([snapshot]);
  return next.length > max ? next.slice(next.length - max) : next;
}

/** Case-insensitive (Turkish locale) match on label, hint and id; every word must hit. */
export function commandSearch<T extends { id: string; label: string; hint?: string }>(
  commands: readonly T[],
  query: string,
): T[] {
  const needle = String(query || "")
    .trim()
    .toLocaleLowerCase("tr-TR");
  if (!needle) return (commands || []).slice();
  const words = needle.split(/\s+/);
  return (commands || []).filter((command) => {
    const haystack = [command.label, command.hint || "", command.id].join(" ").toLocaleLowerCase("tr-TR");
    return words.every((word) => haystack.includes(word));
  });
}
