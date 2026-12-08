import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ArchState } from "@architect-studio/core";
import { CloneError, assertClonePath, cloneProject } from "../src/clone";

const fixtureProject = join(__dirname, "fixtures", "clone", "project");
const snapshotPath = join(__dirname, "__snapshots__", "clone.json");
const update = process.env.UPDATE_CLONE_GOLDEN === "1";

const state: ArchState = {
  version: 1,
  nodes: [
    { id: "api-svc", kind: "service", name: "API Service", props: { tech: "http" } },
    { id: "orders-db", kind: "database", name: "Orders DB", props: { tech: "sql" } },
  ],
  edges: [{ id: "edge-api-svc-orders-db", from: "api-svc", to: "orders-db", protocol: "sql" }],
  decisions: [
    {
      id: "adr-001",
      title: "Use PostgreSQL",
      context: "Relational orders need transactions.",
      decision: "PostgreSQL is the system of record.",
      alternatives: [],
    },
  ],
  entities: [
    {
      id: "ent-order",
      name: "Order",
      description: "A customer order.",
      serviceId: "api-svc",
      databaseId: "orders-db",
      fields: [{ name: "id", type: "uuid", required: true, unique: false, primary: true }],
      relations: [],
    },
  ],
};

let scratch: string;

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), "clone-test-"));
});

afterEach(() => {
  rmSync(scratch, { recursive: true, force: true });
});

function project(name = "project"): string {
  const target = join(scratch, name);
  cpSync(fixtureProject, target, { recursive: true });
  return target;
}

function listed(root: string, relativePath: string): string[] {
  try {
    return readdirSync(join(root, relativePath)).sort();
  } catch {
    return [];
  }
}

describe("cloneProject", () => {
  it("keeps existing files, writes the rest, and matches the golden output", async () => {
    const root = project();
    const result = await cloneProject({ root, state });

    expect(result.created).toContain("openapi.yaml");
    expect(result.created).toContain("diagram.mmd");
    expect(result.created).toContain("tasks/T-001.md");
    expect(result.skipped).toEqual(["ARCHITECTURE.md"]);
    expect(result.created).not.toContain("ARCHITECTURE.md");

    // The hand-written file survives byte for byte and the project's own code
    // is never part of the generated set.
    expect(readFileSync(join(root, "ARCHITECTURE.md"), "utf8")).toBe(
      readFileSync(join(fixtureProject, "ARCHITECTURE.md"), "utf8"),
    );
    expect(readFileSync(join(root, "src/index.ts"), "utf8")).toBe(
      readFileSync(join(fixtureProject, "src/index.ts"), "utf8"),
    );

    const snapshot = {
      sha256: result.sha256,
      created: result.created,
      skipped: result.skipped,
      unchanged: result.unchanged,
      architecture: readFileSync(join(root, "ARCHITECTURE.md"), "utf8"),
      diagram: readFileSync(join(root, "diagram.mmd"), "utf8"),
    };
    if (update || !existsSync(snapshotPath)) {
      mkdirSync(join(__dirname, "__snapshots__"), { recursive: true });
      writeFileSync(snapshotPath, `${JSON.stringify(snapshot, null, 2)}\n`);
    }
    expect(snapshot, `golden output drifted; review the change, then run UPDATE_CLONE_GOLDEN=1 pnpm nx run reverse:test`).toEqual(
      JSON.parse(readFileSync(snapshotPath, "utf8")),
    );
  });

  it("writes nothing in a dry run but reports the same plan", async () => {
    const root = project();
    const planned = await cloneProject({ root, state, dryRun: true });

    expect(planned.created).not.toHaveLength(0);
    expect(existsSync(join(root, "openapi.yaml"))).toBe(false);
    expect(listed(root, "tasks")).toEqual([]);

    const applied = await cloneProject({ root, state });
    expect(applied.sha256).toBe(planned.sha256);
    expect(applied.created).toEqual(planned.created);
  });

  it("overwrites an existing file only when force is set", async () => {
    const root = project();
    const result = await cloneProject({ root, state, force: true });

    expect(result.changed).toEqual(["ARCHITECTURE.md"]);
    expect(result.skipped).toEqual([]);
    expect(readFileSync(join(root, "ARCHITECTURE.md"), "utf8")).toContain("# Architecture");
    expect(readFileSync(join(root, "ARCHITECTURE.md"), "utf8")).not.toContain("Legacy shop architecture");
  });

  it("is idempotent: a second clone finds every generated file unchanged", async () => {
    const root = project();
    await cloneProject({ root, state, force: true });
    const second = await cloneProject({ root, state });

    expect(second.created).toEqual([]);
    expect(second.changed).toEqual([]);
    expect(second.skipped).toEqual([]);
    expect(second.unchanged.length).toBeGreaterThan(0);
    expect(second.unchanged).toContain("ARCHITECTURE.md");
    expect(second.unchanged).toContain("openapi.yaml");
  });

  it("produces the same digest for identical trees and identical state", async () => {
    const first = await cloneProject({ root: project("first"), state });
    const second = await cloneProject({ root: project("second"), state });

    expect(first.sha256).toBe(second.sha256);
    expect(first.created).toEqual(second.created);

    const third = await cloneProject({ root: project("third"), state: structuredClone(state) });
    expect(third.sha256).toBe(first.sha256);
  });

  it("changes the digest when the existing tree differs", async () => {
    const first = await cloneProject({ root: project("first"), state });
    const other = project("other");
    writeFileSync(join(other, "ARCHITECTURE.md"), "# Different team notes\n");
    const second = await cloneProject({ root: other, state });

    expect(second.sha256).not.toBe(first.sha256);
  });

  it("rejects traversal and absolute paths", () => {
    for (const unsafe of ["../etc/passwd", "a/../../b", "/etc/passwd", "C:\\Windows\\win.ini", "", "   "]) {
      expect(() => assertClonePath(unsafe), unsafe).toThrow(CloneError);
      try {
        assertClonePath(unsafe);
      } catch (error) {
        expect((error as CloneError).code).toBe("path_escape");
      }
    }
    expect(assertClonePath("tasks/./T-001.md")).toBe("tasks/T-001.md");
  });

  it("refuses to write through a symlink that leaves the project", async () => {
    const root = project();
    const outside = join(scratch, "outside");
    mkdirSync(outside, { recursive: true });
    symlinkSync(outside, join(root, "tasks"));

    await expect(cloneProject({ root, state })).rejects.toMatchObject({ code: "symlink_rejected" });
    expect(readdirSync(outside)).toEqual([]);
    expect(existsSync(join(root, "openapi.yaml"))).toBe(false);
  });

  it("refuses a symlinked target even when force is set", async () => {
    const root = project();
    const outsideFile = join(scratch, "outside.md");
    writeFileSync(outsideFile, "must not be overwritten\n");
    rmSync(join(root, "ARCHITECTURE.md"));
    symlinkSync(outsideFile, join(root, "ARCHITECTURE.md"));

    await expect(cloneProject({ root, state, force: true })).rejects.toMatchObject({ code: "symlink_rejected" });
    expect(readFileSync(outsideFile, "utf8")).toBe("must not be overwritten\n");
  });

  it("rejects a missing root and an invalid architecture with stable codes", async () => {
    await expect(cloneProject({ root: join(scratch, "missing"), state })).rejects.toMatchObject({ code: "invalid_root" });
    await expect(
      cloneProject({
        root: project(),
        state: {
          ...state,
          edges: [{ id: "edge-missing", from: "api-svc", to: "nope", protocol: "http" }],
        },
      }),
    ).rejects.toMatchObject({ code: "invalid_architecture" });
  });
});
