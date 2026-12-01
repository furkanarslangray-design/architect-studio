import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { ArchState } from "@architect-studio/core";
import { createPostgresStore, type TenantedStore } from "@architect-studio/db";

type SqliteModule = typeof import("node:sqlite");

let sqliteModule: SqliteModule | undefined;

/**
 * `node:sqlite` still labels itself experimental even though the API used here
 * is stable, and Node prints that warning on first load. Mute warnings only for
 * that import and restore every listener afterwards, so unrelated warnings are
 * never swallowed.
 */
function loadSqlite(): SqliteModule {
  if (sqliteModule) return sqliteModule;
  const listeners = process.listeners("warning");
  process.removeAllListeners("warning");
  try {
    sqliteModule = require("node:sqlite") as SqliteModule;
    return sqliteModule;
  } finally {
    for (const listener of listeners) process.on("warning", listener);
  }
}

/**
 * Project and revision history for "reopen where you left off".
 *
 * `node:sqlite` is used instead of `better-sqlite3` so the store adds no
 * dependency and no native build: the runtime is already pinned to a Node
 * version that ships it. `ARCHITECT_DB` selects the file; without one (the
 * default for `createServer()` and the tests) everything stays in memory, so
 * today's behavior is unchanged. An unopenable path also falls back to memory
 * instead of failing every request.
 */

export interface Project {
  id: string;
  name: string;
  createdAt: string;
  revisionCount: number;
}

export interface RevisionSummary {
  id: string;
  projectId: string;
  message: string;
  source: string;
  createdAt: string;
}

export interface Revision extends RevisionSummary {
  state: ArchState;
}

export interface ProjectPackage {
  id: string;
  projectId: string;
  revisionId: string | null;
  sha256: string;
  bytes: number;
  createdAt: string;
}

export interface ProjectStoreOptions {
  /** SQLite file path; omitted or `":memory:"` keeps everything in memory. */
  path?: string;
  /** Newest revisions kept per project (default 50). */
  maxRevisions?: number;
  /** How long a write waits for another process's lock (default 5000 ms). */
  busyTimeoutMs?: number;
  now?: () => Date;
}

export interface ProjectStore {
  readonly mode: "file" | "memory";
  readonly path: string | null;
  readonly maxRevisions: number;
  readonly schemaVersion: number;
  createProject(name: string): Project;
  listProjects(): Project[];
  getProject(id: string): Project | undefined;
  listRevisions(projectId: string): RevisionSummary[];
  getRevision(projectId: string, revisionId: string): Revision | undefined;
  addRevision(
    projectId: string,
    input: { state: ArchState; message?: string; source?: string },
  ): Revision | undefined;
  restoreRevision(projectId: string, revisionId: string): Revision | undefined;
  addPackage(input: {
    projectId: string;
    revisionId?: string;
    sha256: string;
    bytes: number;
  }): ProjectPackage | undefined;
  countPackages(projectId: string): number;
  /**
   * Tenant-scoped facade. This store is the local single-writer one, so it
   * hands back itself; the hosted store uses the id to filter every query.
   */
  forUser(userId: string): ProjectStore;
  close(): void;
}

type Row = Record<string, unknown>;
type Statement = {
  all: (...params: unknown[]) => Row[];
  get: (...params: unknown[]) => Row | undefined;
  run: (...params: unknown[]) => unknown;
};
type Database = {
  exec: (sql: string) => void;
  prepare: (sql: string) => Statement;
  close: () => void;
};

const DEFAULT_MAX_REVISIONS = 50;
const DEFAULT_BUSY_TIMEOUT_MS = 5000;

/** Bumped whenever the schema below changes; migrations run before the store is used. */
export const SCHEMA_VERSION = 1;

type SchemaMigration = { version: number; apply: (db: Database) => void };

/**
 * Ordered, idempotent upgrades applied on open. Version 1 is the baseline
 * created by the statements in `createProjectStore`; any future column or index
 * belongs here so an existing database file keeps working.
 */
const MIGRATIONS: SchemaMigration[] = [];

function readSchemaVersion(db: Database): number {
  const row = db.prepare("PRAGMA user_version").get() as { user_version?: number } | undefined;
  return Number(row?.user_version ?? 0);
}

function openDatabase(path: string | undefined): {
  db: Database;
  mode: ProjectStore["mode"];
  path: string | null;
} {
  if (!path || path === ":memory:" || path === "memory") {
    return { db: new (loadSqlite().DatabaseSync)(":memory:") as unknown as Database, mode: "memory", path: null };
  }
  try {
    mkdirSync(dirname(path), { recursive: true });
    return { db: new (loadSqlite().DatabaseSync)(path) as unknown as Database, mode: "file", path };
  } catch {
    return { db: new (loadSqlite().DatabaseSync)(":memory:") as unknown as Database, mode: "memory", path: null };
  }
}

function projectFrom(row: Row): Project {
  return {
    id: String(row.id),
    name: String(row.name),
    createdAt: String(row.created_at),
    revisionCount: Number(row.revision_count ?? 0),
  };
}

function revisionSummaryFrom(row: Row): RevisionSummary {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    message: String(row.message),
    source: String(row.source),
    createdAt: String(row.created_at),
  };
}

export function createProjectStore(options: ProjectStoreOptions = {}): ProjectStore {
  const { db, mode, path } = openDatabase(options.path);
  const maxRevisions = Math.max(1, options.maxRevisions ?? DEFAULT_MAX_REVISIONS);
  const busyTimeoutMs = Math.max(0, options.busyTimeoutMs ?? DEFAULT_BUSY_TIMEOUT_MS);
  const now = options.now ?? (() => new Date());

  // WAL lets a reader (a second process, the CLI, a test worker) keep working
  // while another connection writes, and busy_timeout makes a concurrent writer
  // wait inside SQLite instead of failing with SQLITE_BUSY — a single lock
  // mechanism, no retry loop in JavaScript. Both pragmas are no-ops for
  // `:memory:`.
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA busy_timeout = ${busyTimeoutMs};
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS revisions (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      state_json TEXT NOT NULL,
      message TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'manual',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS revisions_by_project ON revisions(project_id, created_at);
    CREATE TABLE IF NOT EXISTS packages (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      revision_id TEXT,
      sha256 TEXT NOT NULL,
      bytes INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  let schemaVersion = readSchemaVersion(db);
  for (const migration of MIGRATIONS) {
    if (migration.version <= schemaVersion) continue;
    migration.apply(db);
    schemaVersion = migration.version;
  }
  if (schemaVersion < SCHEMA_VERSION) {
    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
    schemaVersion = SCHEMA_VERSION;
  }

  const projectRow = (id: string): Row | undefined =>
    db
      .prepare(
        `SELECT p.id, p.name, p.created_at,
                (SELECT COUNT(*) FROM revisions r WHERE r.project_id = p.id) AS revision_count
           FROM projects p WHERE p.id = ?`,
      )
      .get(id);

  const prune = (projectId: string) => {
    db.prepare(
      `DELETE FROM revisions WHERE project_id = ? AND id NOT IN (
         SELECT id FROM revisions WHERE project_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?
         )`,
    ).run(projectId, projectId, maxRevisions);
  };

  const store: ProjectStore = {
    mode,
    schemaVersion,
    path,
    maxRevisions,

    createProject(name) {
      const project: Project = {
        id: randomUUID(),
        name,
        createdAt: now().toISOString(),
        revisionCount: 0,
      };
      db.prepare("INSERT INTO projects (id, name, created_at) VALUES (?, ?, ?)").run(
        project.id,
        project.name,
        project.createdAt,
      );
      return project;
    },

    listProjects() {
      return db
        .prepare(
          `SELECT p.id, p.name, p.created_at,
                  (SELECT COUNT(*) FROM revisions r WHERE r.project_id = p.id) AS revision_count
             FROM projects p ORDER BY p.created_at DESC, p.rowid DESC`,
        )
        .all()
        .map(projectFrom);
    },

    getProject(id) {
      const row = projectRow(id);
      return row ? projectFrom(row) : undefined;
    },

    listRevisions(projectId) {
      return db
        .prepare(
          `SELECT id, project_id, message, source, created_at FROM revisions
            WHERE project_id = ? ORDER BY created_at DESC, rowid DESC`,
        )
        .all(projectId)
        .map(revisionSummaryFrom);
    },

    getRevision(projectId, revisionId) {
      const row = db
        .prepare("SELECT * FROM revisions WHERE project_id = ? AND id = ?")
        .get(projectId, revisionId);
      if (!row) return undefined;
      return { ...revisionSummaryFrom(row), state: JSON.parse(String(row.state_json)) as ArchState };
    },

    addRevision(projectId, input) {
      if (!projectRow(projectId)) return undefined;
      const revision: Revision = {
        id: randomUUID(),
        projectId,
        message: input.message ?? "",
        source: input.source ?? "manual",
        createdAt: now().toISOString(),
        state: input.state,
      };
      db.prepare(
        "INSERT INTO revisions (id, project_id, state_json, message, source, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).run(
        revision.id,
        revision.projectId,
        JSON.stringify(revision.state),
        revision.message,
        revision.source,
        revision.createdAt,
      );
      prune(projectId);
      return revision;
    },

    restoreRevision(projectId, revisionId) {
      const revision = store.getRevision(projectId, revisionId);
      if (!revision) return undefined;
      return store.addRevision(projectId, {
        state: revision.state,
        message: `Restored ${revisionId}`,
        source: "restore",
      });
    },

    addPackage(input) {
      if (!projectRow(input.projectId)) return undefined;
      const record: ProjectPackage = {
        id: randomUUID(),
        projectId: input.projectId,
        revisionId: input.revisionId ?? null,
        sha256: input.sha256,
        bytes: input.bytes,
        createdAt: now().toISOString(),
      };
      db.prepare(
        "INSERT INTO packages (id, project_id, revision_id, sha256, bytes, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).run(record.id, record.projectId, record.revisionId, record.sha256, record.bytes, record.createdAt);
      return record;
    },

    countPackages(projectId) {
      const row = db.prepare("SELECT COUNT(*) AS total FROM packages WHERE project_id = ?").get(projectId);
      return Number(row?.total ?? 0);
    },

    forUser() {
      return store;
    },

    close() {
      try {
        db.close();
      } catch {
        // Closing twice (or after a failed open) is harmless for callers.
      }
    },
  };

  return store;
}

/**
 * The one place that decides where history lives.
 *
 * `DATABASE_URL` selects the hosted Postgres store; without it the sqlite store
 * above is used exactly as before, so the CLI, `createServer()` and every test
 * keep their current behaviour. The Postgres branch is async by nature, so the
 * two are told apart by `kind` instead of pretending to share a signature.
 */
export type StoreFromEnv =
  | { kind: "sqlite"; store: ProjectStore }
  | { kind: "postgres"; store: TenantedStore };

export function createStoreFromEnv(env: NodeJS.ProcessEnv = process.env): StoreFromEnv {
  const connectionString = env.DATABASE_URL?.trim();
  if (connectionString) {
    return { kind: "postgres", store: createPostgresStore({ connectionString }) };
  }
  return { kind: "sqlite", store: createProjectStore({ path: env.ARCHITECT_DB }) };
}
