import { describe, expect, it } from "vitest";
import { parseState } from "@architect-studio/core";
import { buildPackage } from "@architect-studio/packager";
import { repairArtifacts, validateArtifacts } from "../src";

/** Deterministic PRNG so a failure is reproducible from the seed. */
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

const state = parseState({
  version: 1,
  nodes: [
    { id: "svc", kind: "service", name: "Orders API", props: { framework: "fastify" } },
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
      fields: [
        { name: "id", type: "uuid", required: true, primary: true },
        { name: "total", type: "decimal", required: true },
      ],
      relations: [],
    },
  ],
});

const MUTATIONS: Array<(value: string, random: () => number) => string> = [
  // Truncated mid-document (an interrupted write).
  (value, random) => value.slice(0, Math.max(0, Math.floor(value.length * random()))),
  // Invalid UTF-8 replacement characters.
  (value, random) => `${value.slice(0, Math.floor(value.length * random()))}\uFFFD\uFFFD${value.slice(Math.floor(value.length * random()))}`,
  // NUL bytes from a binary file copied into a text artifact.
  (value, random) => {
    const at = Math.floor(value.length * random());
    return `${value.slice(0, at)}\u0000${value.slice(at)}`;
  },
  // Broken YAML/JSON punctuation.
  (value, random) => `${value.slice(0, Math.floor(value.length * random()))}{{{ ::: ${value.slice(Math.floor(value.length * random()))}`,
  // Duplicated model/task blocks.
  (value) => `${value}\n${value}`,
  // Empty file.
  () => "",
];

describe("validators fuzz", () => {
  it("never throws on corrupted artifacts and always returns a well-formed report", async () => {
    const built = await buildPackage(state);
    const names = Object.keys(built.files);
    expect(names.length).toBeGreaterThan(0);
    const random = mulberry32(0xc0ffee);

    for (let round = 0; round < 60; round += 1) {
      const files = { ...built.files };
      const target = names[Math.floor(random() * names.length)];
      const mutation = MUTATIONS[Math.floor(random() * MUTATIONS.length)];
      files[target] = mutation(files[target], random);

      let report;
      expect(() => {
        report = validateArtifacts(files, { requireTaskFiles: true });
      }).not.toThrow();
      expect(typeof report!.ok).toBe("boolean");
      expect(report!.checksRun).toBeGreaterThan(0);
      expect(report!.passRate).toBeGreaterThanOrEqual(0);
      expect(report!.passRate).toBeLessThanOrEqual(1);
      expect(Array.isArray(report!.issues)).toBe(true);
      for (const issue of report!.issues) {
        expect(typeof issue.file).toBe("string");
        expect(typeof issue.message).toBe("string");
      }
    }
  });

  it("self-heal always returns a file map, even for hostile input", () => {
    const random = mulberry32(42);
    const alphabet = ["", "openapi:", "paths:", "\u0000", "\uFFFD", "{", "}", "model X {", "---", "  :"];
    for (let round = 0; round < 40; round += 1) {
      const files: Record<string, string> = {};
      const entries = Math.floor(random() * 5);
      for (let entry = 0; entry < entries; entry += 1) {
        const key = ["openapi.yaml", "asyncapi.yaml", "prisma/schema.prisma", "TASKS.md", `tasks/T-00${entry}.md`][entry % 5];
        const pieces = Math.floor(random() * 12);
        let content = "";
        for (let piece = 0; piece < pieces; piece += 1) {
          content += alphabet[Math.floor(random() * alphabet.length)];
        }
        files[key] = content;
      }

      let repaired;
      expect(() => {
        repaired = repairArtifacts(files);
      }).not.toThrow();
      expect(repaired!.files).toBeTypeOf("object");
      expect(typeof repaired!.rounds).toBe("number");
      // Repair is idempotent enough to be re-validated safely.
      expect(() => validateArtifacts(repaired!.files)).not.toThrow();
    }
  });
});
