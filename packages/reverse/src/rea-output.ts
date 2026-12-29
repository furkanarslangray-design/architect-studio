import type { ReaCategory, ReaEvidence, ReaFinding } from "./rea-types";
import { finding } from "./rea-findings";

export function dedupe(findings: ReaFinding[]): ReaFinding[] {
  const seen = new Map<string, ReaFinding>();
  for (const item of findings) {
    const key = `${item.category}:${item.title}`;
    const existing = seen.get(key);
    if (!existing) {
      seen.set(key, item);
      continue;
    }
    for (const evidence of item.evidence) {
      if (existing.evidence.length >= 12) break;
      if (!existing.evidence.some((entry) => entry.path === evidence.path)) existing.evidence.push(evidence);
    }
    existing.confidence = Math.max(existing.confidence, item.confidence);
  }
  return [...seen.values()];
}

const CATEGORY_ALIASES: Record<string, ReaCategory> = {
  runtime: "runtime",
  framework: "framework",
  library: "framework",
  datastore: "datastore",
  database: "datastore",
  storage: "datastore",
  messaging: "messaging",
  queue: "messaging",
  integration: "integration",
  api: "integration",
  artifact: "artifact",
  binary: "artifact",
  package: "package",
  dependency: "package",
  secret: "secret",
  config: "secret",
  architecture: "architecture",
};

export function normalizeCategory(value: unknown): ReaCategory {
  if (typeof value !== "string") return "artifact";
  return CATEGORY_ALIASES[value.toLowerCase()] ?? "artifact";
}

export function normalizeEvidence(value: unknown): ReaEvidence[] {
  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      if (typeof item === "string") return [{ source: "rea", path: item }];
      if (item && typeof item === "object") {
        const record = item as Record<string, unknown>;
        const source = typeof record.source === "string" ? record.source : "rea";
        const path = typeof record.path === "string" ? record.path : typeof record.file === "string" ? record.file : undefined;
        const line = typeof record.line === "number" ? record.line : undefined;
        const snippet = typeof record.snippet === "string" ? record.snippet : typeof record.detail === "string" ? record.detail : undefined;
        return [{ source, ...(path ? { path } : {}), ...(line ? { line } : {}), ...(snippet ? { snippet } : {}) }];
      }
      return [];
    });
  }
  if (typeof value === "string") return [{ source: "rea", snippet: value }];
  return [];
}

/**
 * REA's Evidence record is a large, versioned document. When it does not carry
 * a flat `findings` list this projects the parts Architect Studio can consume
 * (modules, Electron boundaries, packages) into findings.
 */
export function deriveEvidenceFindings(payload: unknown): ReaFinding[] {
  if (!payload || typeof payload !== "object") return [];
  const record = payload as Record<string, unknown>;
  const envelope =
    record.evidence && typeof record.evidence === "object"
      ? (record.evidence as Record<string, unknown>)
      : record;
  const derived: ReaFinding[] = [];
  // `analyze-javascript-application` returns an Evidence envelope whose
  // `normalized_result` holds the JavaScript application graph.
  const application = record.normalized_result;
  if (application && typeof application === "object") {
    derived.push(...deriveApplicationFindings(application as Record<string, unknown>));
  }
  const pathOf = (item: unknown): ReaEvidence | undefined => {
    if (typeof item === "string") return { source: "rea", path: item };
    if (item && typeof item === "object") {
      const entry = item as Record<string, unknown>;
      const path = [entry.path, entry.file, entry.id, entry.name].find((value): value is string => typeof value === "string");
      if (path) return { source: "rea", path };
    }
    return undefined;
  };

  const modules = Array.isArray(envelope.modules) ? envelope.modules : [];
  if (modules.length > 0) {
    const evidence = modules.map(pathOf).filter((item): item is ReaEvidence => item !== undefined).slice(0, 8);
    derived.push(
      finding(
        "architecture",
        "Reconstructed JavaScript modules",
        `REA reconstructed ${modules.length} module(s) from the JavaScript application.`,
        0.8,
        evidence,
      ),
    );
  }

  const boundaries = Array.isArray(envelope.boundaries) ? envelope.boundaries : [];
  if (boundaries.length > 0) {
    const evidence = boundaries.map(pathOf).filter((item): item is ReaEvidence => item !== undefined).slice(0, 8);
    derived.push(
      finding(
        "runtime",
        "Electron process boundaries",
        `REA mapped ${boundaries.length} boundary(ies) between the main and renderer processes.`,
        0.75,
        evidence,
      ),
    );
  }

  const packages = Array.isArray(envelope.packages) ? envelope.packages : [];
  if (packages.length > 0) {
    const names = packages
      .map((item) => (typeof item === "string" ? item : (item as Record<string, unknown>)?.name))
      .filter((name): name is string => typeof name === "string");
    derived.push(
      finding(
        "package",
        "Recovered dependencies",
        `REA recovered ${packages.length} package reference(s) from the artifact.`,
        0.7,
        names.slice(0, 8).map((name) => ({ source: "rea", snippet: name })),
      ),
    );
  }

  return derived;
}

/** Normalises whatever JSON shape the REA CLI printed into `ReaFinding`s. */
export function normalizeReaOutput(payload: unknown): ReaFinding[] {
  const list: unknown[] = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && Array.isArray((payload as any).findings)
      ? ((payload as any).findings as unknown[])
      : payload && typeof payload === "object" && Array.isArray((payload as any).results)
        ? ((payload as any).results as unknown[])
        : [];
  const normalized = list.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    const title =
      (typeof record.title === "string" && record.title) ||
      (typeof record.name === "string" && record.name) ||
      (typeof record.kind === "string" && record.kind) ||
      undefined;
    if (!title) return [];
    const detail =
      (typeof record.detail === "string" && record.detail) ||
      (typeof record.description === "string" && record.description) ||
      (typeof record.summary === "string" && record.summary) ||
      title;
    const confidence = typeof record.confidence === "number" ? record.confidence : 0.7;
    return [
      finding(normalizeCategory(record.category ?? record.type ?? record.kind), title, detail, confidence, normalizeEvidence(record.evidence ?? record.evidence_list ?? record.paths)      ),
    ];
  });
  if (normalized.length > 0) return normalized;
  return deriveEvidenceFindings(payload);
}

interface GraphNodeLike {
  kind?: unknown;
  identity?: { key?: unknown };
  observations?: Array<{ label?: unknown; properties?: Record<string, unknown> }>;
}

export function graphNodeLabel(node: GraphNodeLike): string | undefined {
  const observations = Array.isArray(node.observations) ? node.observations : [];
  for (const observation of observations) {
    if (typeof observation?.label === "string" && observation.label.trim()) return observation.label.trim();
    const properties = observation?.properties;
    if (properties && typeof properties === "object") {
      for (const field of ["value", "url", "name", "path"]) {
        const candidate = properties[field];
        if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
      }
    }
  }
  return typeof node.identity?.key === "string" ? node.identity.key : undefined;
}

const ENDPOINT_PATTERN = /^(?:https?|wss?):\/\/|^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(?::\d+)?(?:[/?#]|$)/i;

/**
 * Projects REA's JavaScript application graph (`normalized_result`) into
 * findings: reconstructed modules, inventoried assets, recovered packages,
 * real external endpoints and Electron process boundaries.
 */
export function deriveApplicationFindings(application: Record<string, unknown>): ReaFinding[] {
  const graph =
    application.graph && typeof application.graph === "object"
      ? (application.graph as Record<string, unknown>)
      : undefined;
  const nodes = Array.isArray(graph?.nodes) ? (graph!.nodes as GraphNodeLike[]) : [];
  if (nodes.length === 0) return [];

  const buckets = new Map<string, GraphNodeLike[]>();
  for (const node of nodes) {
    if (!node || typeof node !== "object") continue;
    const kind = typeof node.kind === "string" ? node.kind : "unknown";
    const list = buckets.get(kind);
    if (list) list.push(node);
    else buckets.set(kind, [node]);
  }

  const statistics =
    application.statistics && typeof application.statistics === "object"
      ? (application.statistics as Record<string, unknown>)
      : {};
  const summary =
    application.summary && typeof application.summary === "object"
      ? (application.summary as Record<string, unknown>)
      : {};
  const findings: ReaFinding[] = [];
  const labels = (list: GraphNodeLike[], limit = 8): string[] =>
    list
      .map((node) => graphNodeLabel(node))
      .filter((label): label is string => typeof label === "string" && label.length > 0)
      .slice(0, limit);
  const evidence = (list: GraphNodeLike[], limit = 8): ReaEvidence[] =>
    labels(list, limit).map((label) => ({ source: "rea", snippet: label }));

  const modules = buckets.get("javascript-module") ?? [];
  const parsedFiles = typeof statistics.parsed_javascript_files === "number" ? statistics.parsed_javascript_files : undefined;
  const astNodes = typeof statistics.visited_ast_nodes === "number" ? statistics.visited_ast_nodes : undefined;
  if (modules.length > 0 || (parsedFiles ?? 0) > 0) {
    const details = [
      modules.length > 0 ? `${modules.length} module reference(s)` : undefined,
      parsedFiles !== undefined ? `${parsedFiles} parsed file(s)` : undefined,
      astNodes !== undefined ? `${astNodes} AST node(s)` : undefined,
    ]
      .filter(Boolean)
      .join(", ");
    findings.push(
      finding(
        "architecture",
        "Reconstructed JavaScript modules",
        `REA reconstructed ${details} from the application.`,
        0.8,
        evidence(modules),
      ),
    );
  }

  const assets = buckets.get("javascript-asset") ?? [];
  if (assets.length > 0) {
    findings.push(
      finding(
        "artifact",
        "JavaScript application assets",
        `REA inventoried ${assets.length} JavaScript asset(s).`,
        0.7,
        evidence(assets),
      ),
    );
  }

  const packages = buckets.get("package") ?? [];
  const packageNames = [...new Set(labels(packages, 12))];
  if (packageNames.length > 0) {
    findings.push(
      finding(
        "package",
        "Recovered dependencies",
        `REA recovered ${packages.length} package reference(s): ${packageNames.slice(0, 6).join(", ")}.`,
        0.7,
        packageNames.map((name) => ({ source: "rea", snippet: name })),
      ),
    );
  }

  const endpoints = [...new Set(labels(buckets.get("endpoint") ?? [], 500).filter((label) => ENDPOINT_PATTERN.test(label)))].slice(0, 8);
  for (const endpoint of endpoints) {
    findings.push(
      finding("integration", `External endpoint ${endpoint}`, "Referenced from the analyzed client bundle.", 0.6, [
        { source: "rea", snippet: endpoint },
      ]),
    );
  }

  const electronNodes = [...(buckets.get("electron-renderer") ?? []), ...(buckets.get("electron-main") ?? [])];
  const ipc = summary.ipc && typeof summary.ipc === "object" ? (summary.ipc as Record<string, unknown>) : {};
  const ipcOperations = typeof ipc.operations === "number" ? ipc.operations : 0;
  if (electronNodes.length > 0 || ipcOperations > 0) {
    findings.push(
      finding(
        "runtime",
        "Electron process boundaries",
        `REA mapped ${electronNodes.length} Electron role node(s) and ${ipcOperations} IPC operation(s).`,
        0.75,
        evidence(electronNodes),
      ),
    );
  }

  return findings;
}

/** Turns REA's declared analysis limitations into bridge warnings. */
export function extractReaLimitations(payload: unknown): string[] {
  if (!payload || typeof payload !== "object") return [];
  const record = payload as Record<string, unknown>;
  const normalized =
    record.normalized_result && typeof record.normalized_result === "object"
      ? (record.normalized_result as Record<string, unknown>)
      : undefined;
  const lists = [record.limitations, normalized?.limitations].filter((item): item is unknown[] => Array.isArray(item));
  return [...new Set(lists.flat().filter((item): item is string => typeof item === "string" && item.trim().length > 0))]
    .slice(0, 4)
    .map((item) => `REA limitation: ${item}`);
}

export function parseJsonPayload(stdout: string): unknown {
  const text = stdout.trim();
  if (!text) return undefined;
  const direct = tryParse(text);
  if (direct !== undefined) return direct;
  const start = text.search(/[[{]/);
  if (start === -1) return undefined;
  return tryParse(text.slice(start, Math.max(text.lastIndexOf("}"), text.lastIndexOf("]")) + 1));
}

export function tryParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

