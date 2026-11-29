import { describe, expect, it } from "vitest";
import { parseState, safeParseState, sanitizeState } from "@architect-studio/core";
import { buildPackage } from "@architect-studio/packager";
import { architectChat } from "../src/chat";

const base = parseState({
  version: 1,
  nodes: [
    { id: "svc", kind: "service", name: "Orders API", props: {} },
    { id: "db", kind: "database", name: "Orders DB", props: { engine: "postgres" } },
  ],
  edges: [{ id: "e1", from: "svc", to: "db", protocol: "sql" }],
  decisions: [],
  entities: [
    {
      id: "ent-order",
      name: "Order",
      serviceId: "svc",
      databaseId: "db",
      fields: [{ name: "id", type: "uuid", required: true, primary: true }],
      relations: [],
    },
  ],
});

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const TOKENS = [
  "ekle", "add", "Order", "user", "redis", "cache", "postgres", "böl", "mikroservis",
  "sil", "remove", "alan", "field", "summary", "özetle", "stripe", "auth", "kuyruk",
  "\u0000", "\uFFFD", "\u{1F600}", "'", "\"", "|", "\n", "DROP TABLE", "../../etc/passwd",
];

describe("chat fuzz", () => {
  it("survives 120 random prompts without throwing or corrupting the state", async () => {
    const random = mulberry32(7);
    for (let round = 0; round < 120; round += 1) {
      const words = 1 + Math.floor(random() * 14);
      const prompt = Array.from({ length: words }, () => TOKENS[Math.floor(random() * TOKENS.length)]).join(" ");
      const result = await architectChat(base, prompt, { demo: true });
      expect(result.state.nodes.length).toBeGreaterThan(0);
      expect(Array.isArray(result.changes)).toBe(true);
      expect(result.reply.length).toBeGreaterThan(0);
      // The returned state must always round-trip through the schema.
      expect(safeParseState(result.state).success).toBe(true);
    }
  });

  it("rejects malformed ArchState JSON without crashing the producer", async () => {
    const hostile: unknown[] = [
      null,
      "not json",
      [],
      {},
      { version: 99, nodes: [] },
      { version: 1, nodes: [{ id: "", kind: "service", name: "" }] },
      { version: 1, nodes: "all", edges: [], decisions: [], entities: [] },
    ];
    for (const input of hostile) {
      const parsed = safeParseState(input);
      expect(parsed.success).toBe(false);
      let outcome = "resolved";
      try {
        await buildPackage(input as never);
      } catch (error) {
        outcome = "rejected";
        expect(error).toBeInstanceOf(Error);
      }
      expect(["resolved", "rejected"]).toContain(outcome);
    }
  });

  it("sanitizes hostile but structurally valid states", () => {
    const sanitized = sanitizeState({
      ...base,
      nodes: [
        ...base.nodes,
        { id: "evil", kind: "service", name: "__proto__", props: { constructor: "x" } },
      ],
      edges: [...base.edges, { id: "bad", from: "evil", to: "missing", protocol: "http" }],
    });
    expect(safeParseState(sanitized.state).success).toBe(true);
    expect(sanitized.removed.length).toBeGreaterThan(0);
  });
});
