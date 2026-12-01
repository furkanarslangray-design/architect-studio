import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseState } from "@architect-studio/core";
import { createProjectStore, DEFAULT_OWNER, SCHEMA_VERSION } from "../src/store";

type SqliteModule = typeof import("node:sqlite");

/**
 * Loads `node:sqlite` the way `store.ts` does: the module still calls itself
 * experimental, and Node prints that warning on first load.
 */
function rawSqlite(): SqliteModule {
  const listeners = process.listeners("warning");
  process.removeAllListeners("warning");
  try {
    return require("node:sqlite") as SqliteModule;
  } finally {
    for (const listener of listeners) process.on("warning", listener);
  }
}

/** Version 1, exactly as the store created it before projects had an owner. */
const V1_SCHEMA = `
  CREATE TABLE projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE revisions (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    state_json TEXT NOT NULL,
    message TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT 'manual',
    created_at TEXT NOT NULL
  );
  CREATE INDEX revisions_by_project ON revisions(project_id, created_at);
  CREATE TABLE packages (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    revision_id TEXT,
    sha256 TEXT NOT NULL,
    bytes INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );
  PRAGMA user_version = 1;
`;

const legacyState = parseState({
  version: 1,
  nodes: [{ id: "svc-1", kind: "service", name: "Legacy API" }],
});

describe("project store schema", () => {
  it("stamps the schema version and keeps an existing file usable", () => {
    const directory = mkdtempSync(join(tmpdir(), "store-schema-"));
    try {
      const path = join(directory, "projects.sqlite");
      const first = createProjectStore({ path });
      expect(first.schemaVersion).toBe(SCHEMA_VERSION);
      const project = first.createProject("Keep me");

      const reopened = createProjectStore({ path });
      expect(reopened.schemaVersion).toBe(SCHEMA_VERSION);
      expect(reopened.getProject(project.id)?.name).toBe("Keep me");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("upgrades a version 1 file to version 2 with its history intact", () => {
    const directory = mkdtempSync(join(tmpdir(), "store-upgrade-"));
    try {
      const path = join(directory, "v1.sqlite");

      // A file written by the previous release: no `user_id` column anywhere.
      const { DatabaseSync } = rawSqlite();
      const legacy = new DatabaseSync(path);
      legacy.exec(V1_SCHEMA);
      legacy
        .prepare("INSERT INTO projects (id, name, created_at) VALUES (?, ?, ?)")
        .run("legacy-project", "Legacy", "2026-01-01T00:00:00.000Z");
      legacy
        .prepare(
          "INSERT INTO revisions (id, project_id, state_json, message, source, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .run(
          "legacy-revision",
          "legacy-project",
          JSON.stringify(legacyState),
          "imported",
          "manual",
          "2026-01-01T00:00:00.000Z",
        );
      legacy.close();

      const upgraded = createProjectStore({ path });
      try {
        expect(SCHEMA_VERSION).toBe(2);
        expect(upgraded.schemaVersion).toBe(2);

        // The projects and their history are still there, and readable.
        expect(upgraded.listProjects().map((project) => project.id)).toEqual(["legacy-project"]);
        expect(upgraded.getProject("legacy-project")?.revisionCount).toBe(1);
        expect(upgraded.getRevision("legacy-project", "legacy-revision")?.message).toBe("imported");
        expect(upgraded.getRevision("legacy-project", "legacy-revision")?.state).toEqual(legacyState);

        // The new column defaults old rows to the local user, so local mode and
        // the unscoped store keep seeing exactly the same history.
        const local = upgraded.forUser(DEFAULT_OWNER);
        expect(local.listProjects().map((project) => project.id)).toEqual(["legacy-project"]);
        expect(local.getRevision("legacy-project", "legacy-revision")?.message).toBe("imported");

        // New rows are tenant-scoped from here on.
        const created = local.createProject("After upgrade");
        expect(local.getProject(created.id)?.name).toBe("After upgrade");
        expect(upgraded.forUser("someone-else").listProjects()).toEqual([]);

        // Writing to the upgraded file works: migrations left nothing behind.
        expect(local.addRevision("legacy-project", { state: legacyState, message: "post-upgrade" })).toBeTruthy();
        expect(local.listRevisions("legacy-project").map((revision) => revision.message)).toEqual([
          "post-upgrade",
          "imported",
        ]);
      } finally {
        upgraded.close();
      }

      // Reopening a version 2 file runs no migration and loses nothing.
      const reopened = createProjectStore({ path });
      try {
        expect(reopened.schemaVersion).toBe(2);
        expect(reopened.listProjects().map((project) => project.name).sort()).toEqual(["After upgrade", "Legacy"]);
      } finally {
        reopened.close();
      }
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
