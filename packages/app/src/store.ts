import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { ArchState } from "@architect-studio/core";
import { createPostgresStore, type TenantedStore } from "@architect-studio/db";
import { LOCAL_USER_ID } from "./auth";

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
  renameProject(id: string, name: string): Project | undefined;
  deleteProject(id: string): boolean;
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
export const SCHEMA_VERSION = 2;

/**
 * Owner of every row written without an explicit tenant: the CLI, `pnpm dev`
 * and the local single-user API. It is the same id `auth.ts` resolves to when
 * no issuer is configured, so local mode reads exactly what it always did.
 */
export const DEFAULT_OWNER = LOCAL_USER_ID;

type SchemaMigration = { version: number; apply: (db: Database) => void };

/**
 * Ordered, idempotent upgrades applied on open. Version 1 is the baseline
 * created by the statements in `createProjectStore`; any future column or index
 * belongs here so an existing database file keeps working.
 */
const MIGRATIONS: SchemaMigration[] = [
  {
    // Version 2 gives every project an owner. Rows written before tenancy
    // existed belonged to the single local user, hence the default.
    version: 2,
    apply(db) {
      const columns = db.prepare("PRAGMA table_info(projects)").all().map((row) => String(row.name));
      if (!columns.includes("user_id")) {
        db.exec(`ALTER TABLE projects ADD COLUMN user_id TEXT NOT NULL DEFAULT '${DEFAULT_OWNER}'`);
      }
      db.exec("CREATE INDEX IF NOT EXISTS projects_by_owner ON projects(user_id, created_at)");
    },
  },
];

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
      created_at TEXT NOT NULL,
      user_id TEXT NOT NULL DEFAULT '${DEFAULT_OWNER}'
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

  // Every statement below takes an optional owner: `undefined` is the unscoped
  // single-user store, a user id filters everything by that tenant. A route
  // only ever holds a `forUser` facade, so it cannot forget the filter.
  const projectRow = (id: string, owner?: string): Row | undefined =>
    db
      .prepare(
        `SELECT p.id, p.name, p.created_at,
                (SELECT COUNT(*) FROM revisions r WHERE r.project_id = p.id) AS revision_count
           FROM projects p WHERE p.id = ?${owner ? " AND p.user_id = ?" : ""}`,
      )
      .get(...(owner ? [id, owner] : [id]));

  const prune = (projectId: string) => {
    db.prepare(
      `DELETE FROM revisions WHERE project_id = ? AND id NOT IN (
         SELECT id FROM revisions WHERE project_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?
         )`,
    ).run(projectId, projectId, maxRevisions);
  };

  const listProjectsFor = (owner?: string): Project[] =>
    db
      .prepare(
        `SELECT p.id, p.name, p.created_at,
                (SELECT COUNT(*) FROM revisions r WHERE r.project_id = p.id) AS revision_count
           FROM projects p ${owner ? "WHERE p.user_id = ?" : ""}
          ORDER BY p.created_at DESC, p.rowid DESC`,
      )
      .all(...(owner ? [owner] : []))
      .map(projectFrom);

  const createProjectFor = (name: string, owner: string): Project => {
    const project: Project = {
      id: randomUUID(),
      name,
      createdAt: now().toISOString(),
      revisionCount: 0,
    };
    db.prepare("INSERT INTO projects (id, name, created_at, user_id) VALUES (?, ?, ?, ?)").run(
      project.id,
      project.name,
      project.createdAt,
      owner,
    );
    return project;
  };

  const renameProjectFor = (id: string, name: string, owner?: string): Project | undefined => {
    db.prepare(`UPDATE projects SET name = ? WHERE id = ?${owner ? " AND user_id = ?" : ""}`).run(
      ...(owner ? [name, id, owner] : [name, id]),
    );
    const row = projectRow(id, owner);
    return row ? projectFrom(row) : undefined;
  };

  const deleteProjectFor = (id: string, owner?: string): boolean => {
    const result = db
      .prepare(`DELETE FROM projects WHERE id = ?${owner ? " AND user_id = ?" : ""}`)
      .run(...(owner ? [id, owner] : [id])) as { changes?: number | bigint };
    return Number(result.changes ?? 0) > 0;
  };

  const listRevisionsFor = (projectId: string, owner?: string): RevisionSummary[] => {
    if (owner && !projectRow(projectId, owner)) return [];
    return db
      .prepare(
        `SELECT id, project_id, message, source, created_at FROM revisions
          WHERE project_id = ? ORDER BY created_at DESC, rowid DESC`,
      )
      .all(projectId)
      .map(revisionSummaryFrom);
  };

  const getRevisionFor = (
    projectId: string,
    revisionId: string,
    owner?: string,
  ): Revision | undefined => {
    if (owner && !projectRow(projectId, owner)) return undefined;
    const row = db
      .prepare("SELECT * FROM revisions WHERE project_id = ? AND id = ?")
      .get(projectId, revisionId);
    if (!row) return undefined;
    return { ...revisionSummaryFrom(row), state: JSON.parse(String(row.state_json)) as ArchState };
  };

  const addRevisionFor = (
    projectId: string,
    input: { state: ArchState; message?: string; source?: string },
    owner?: string,
  ): Revision | undefined => {
    if (!projectRow(projectId, owner)) return undefined;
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
  };

  const restoreFor = (projectId: string, revisionId: string, owner?: string) => {
    const revision = getRevisionFor(projectId, revisionId, owner);
    if (!revision) return undefined;
    return addRevisionFor(
      projectId,
      { state: revision.state, message: `Restored ${revisionId}`, source: "restore" },
      owner,
    );
  };

  const addPackageFor = (
    input: { projectId: string; revisionId?: string; sha256: string; bytes: number },
    owner?: string,
  ): ProjectPackage | undefined => {
    if (!projectRow(input.projectId, owner)) return undefined;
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
  };

  const countPackagesFor = (projectId: string, owner?: string): number => {
    if (owner && !projectRow(projectId, owner)) return 0;
    const row = db.prepare("SELECT COUNT(*) AS total FROM packages WHERE project_id = ?").get(projectId);
    return Number(row?.total ?? 0);
  };

  /** One owner's view: every method filters on `owner`, and `forUser` returns itself. */
  const tenantStore = (owner: string): ProjectStore => {
    const tenant: ProjectStore = {
      mode,
      schemaVersion,
      path,
      maxRevisions,
      createProject: (name) => createProjectFor(name, owner),
      listProjects: () => listProjectsFor(owner),
      getProject: (id) => {
        const row = projectRow(id, owner);
        return row ? projectFrom(row) : undefined;
      },
      renameProject: (id, name) => renameProjectFor(id, name, owner),
      deleteProject: (id) => deleteProjectFor(id, owner),
      listRevisions: (projectId) => listRevisionsFor(projectId, owner),
      getRevision: (projectId, revisionId) => getRevisionFor(projectId, revisionId, owner),
      addRevision: (projectId, input) => addRevisionFor(projectId, input, owner),
      restoreRevision: (projectId, revisionId) => restoreFor(projectId, revisionId, owner),
      addPackage: (input) => addPackageFor(input, owner),
      countPackages: (projectId) => countPackagesFor(projectId, owner),
      forUser: () => tenant,
      close: () => undefined,
    };
    return tenant;
  };

  const store: ProjectStore = {
    mode,
    schemaVersion,
    path,
    maxRevisions,

    createProject(name) {
      return createProjectFor(name, DEFAULT_OWNER);
    },

    listProjects() {
      return listProjectsFor();
    },

    getProject(id) {
      const row = projectRow(id);
      return row ? projectFrom(row) : undefined;
    },

    renameProject(id, name) {
      return renameProjectFor(id, name);
    },

    deleteProject(id) {
      return deleteProjectFor(id);
    },

    listRevisions(projectId) {
      return listRevisionsFor(projectId);
    },

    getRevision(projectId, revisionId) {
      return getRevisionFor(projectId, revisionId);
    },

    addRevision(projectId, input) {
      return addRevisionFor(projectId, input);
    },

    restoreRevision(projectId, revisionId) {
      return restoreFor(projectId, revisionId);
    },

    addPackage(input) {
      return addPackageFor(input);
    },

    countPackages(projectId) {
      return countPackagesFor(projectId);
    },

    forUser(userId) {
      const owner = userId?.trim() ?? "";
      if (!owner) throw new Error("forUser needs a non-empty user id.");
      return tenantStore(owner);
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

export interface StoreFromEnvOptions {
  /** Explicit connection string; wins over `DATABASE_URL`. */
  connectionString?: string;
  /** sqlite file for the non-Postgres path; wins over `ARCHITECT_DB`. */
  path?: string;
  maxRevisions?: number;
}

export function createStoreFromEnv(
  env: NodeJS.ProcessEnv = process.env,
  options: StoreFromEnvOptions = {},
): StoreFromEnv {
  // The single place that maps configuration to a backend: the server and the
  // CLI both come through here, so `DATABASE_URL` cannot mean two things.
  const connectionString = options.connectionString?.trim() || env.DATABASE_URL?.trim();
  if (connectionString) {
    return {
      kind: "postgres",
      store: createPostgresStore({ connectionString, maxRevisions: options.maxRevisions }),
    };
  }
  return {
    kind: "sqlite",
    store: createProjectStore({ path: options.path ?? env.ARCHITECT_DB, maxRevisions: options.maxRevisions }),
  };
}
