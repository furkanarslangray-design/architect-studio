/**
 * Postgres-backed, tenant-scoped project store.
 *
 * Two constraints shaped this file:
 *
 * 1. **No database driver loads unless a connection string exists.** The local
 *    sqlite path, the CLI and every offline test import this module, so the
 *    ESM-only `postgres` driver is `require`d inside the factory; the schema and
 *    Drizzle are plain JavaScript with no I/O and load with the module. Nothing
 *    here connects until a method is called.
 * 2. **Tenancy is not a parameter.** `forUser(userId)` closes over the id and
 *    every statement filters on it, so a caller cannot forget a `where` clause
 *    and leak another tenant's rows.
 */

import type { ArchState } from "@architect-studio/core";
import { and, desc, eq, sql } from "drizzle-orm";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";

import * as schema from "./schema";
import type {
  Project,
  ProjectPackage,
  Revision,
  RevisionSummary,
  TenantedStore,
  TenantProjectStore,
} from "./types";

type Database = PostgresJsDatabase<typeof schema>;

const DEFAULT_MAX_REVISIONS = 50;
const DEFAULT_POOL_SIZE = 10;

/** Schema version recorded by the committed `drizzle/` migration set. */
export const POSTGRES_SCHEMA_VERSION = 1;

export interface PostgresStoreOptions {
  /** `postgres://user:pass@host:5432/db`; normally `DATABASE_URL`. */
  connectionString: string;
  /** Pool size; keep it small, every process opens its own. */
  max?: number;
  /** Newest revisions kept per project (default 50). */
  maxRevisions?: number;
  /** Seconds to wait for a connection before failing (default 10). */
  connectTimeoutSeconds?: number;
}

function toIso(value: unknown): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

/** `projects.id` is a uuid column; a non-uuid path segment cannot name a row. */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createPostgresStore(options: PostgresStoreOptions): TenantedStore {
  const connectionString = options.connectionString?.trim();
  if (!connectionString) {
    throw new Error("createPostgresStore needs a connection string; set DATABASE_URL.");
  }

  // `postgres` ships ESM only and opens sockets, so it is loaded at the latest
  // possible moment: a sqlite-only process never touches it.
  const postgresModule = require("postgres") as typeof import("postgres");

  const maxRevisions = Math.max(1, options.maxRevisions ?? DEFAULT_MAX_REVISIONS);
  const client = postgresModule.default(connectionString, {
    max: options.max ?? DEFAULT_POOL_SIZE,
    connect_timeout: options.connectTimeoutSeconds ?? 10,
    idle_timeout: 30,
  });
  const db: Database = drizzle(client, { schema });

  const projectColumns = {
    id: schema.projects.id,
    name: schema.projects.name,
    createdAt: schema.projects.createdAt,
    revisionCount: sql<number>`cast(count(${schema.revisions.id}) as int)`,
  };

  function toProject(row: {
    id: string;
    name: string;
    createdAt: Date | string;
    revisionCount?: number | string | null;
  }): Project {
    return {
      id: row.id,
      name: row.name,
      createdAt: toIso(row.createdAt),
      revisionCount: Number(row.revisionCount ?? 0),
    };
  }

  function toRevisionSummary(row: {
    id: string;
    projectId: string;
    message: string;
    source: string;
    createdAt: Date | string;
  }): RevisionSummary {
    return {
      id: row.id,
      projectId: row.projectId,
      message: row.message,
      source: row.source,
      createdAt: toIso(row.createdAt),
    };
  }

  function toPackage(row: {
    id: string;
    projectId: string;
    revisionId: string | null;
    sha256: string;
    bytes: number;
    createdAt: Date | string;
  }): ProjectPackage {
    return {
      id: row.id,
      projectId: row.projectId,
      revisionId: row.revisionId,
      sha256: row.sha256,
      bytes: row.bytes,
      createdAt: toIso(row.createdAt),
    };
  }

  async function getProjectFor(userId: string, id: string): Promise<Project | undefined> {
    const rows = await db
      .select(projectColumns)
      .from(schema.projects)
      .leftJoin(schema.revisions, eq(schema.revisions.projectId, schema.projects.id))
      .where(and(eq(schema.projects.id, id), eq(schema.projects.userId, userId)))
      .groupBy(schema.projects.id, schema.projects.name, schema.projects.createdAt)
      .limit(1);
    return rows[0] ? toProject(rows[0]) : undefined;
  }

  async function listRevisionsFor(userId: string, projectId: string): Promise<RevisionSummary[]> {
    const rows = await db
      .select({
        id: schema.revisions.id,
        projectId: schema.revisions.projectId,
        message: schema.revisions.message,
        source: schema.revisions.source,
        createdAt: schema.revisions.createdAt,
      })
      .from(schema.revisions)
      .innerJoin(schema.projects, eq(schema.revisions.projectId, schema.projects.id))
      .where(and(eq(schema.revisions.projectId, projectId), eq(schema.projects.userId, userId)))
      .orderBy(desc(schema.revisions.createdAt));
    return rows.map(toRevisionSummary);
  }

  async function getRevisionFor(
    userId: string,
    projectId: string,
    revisionId: string,
  ): Promise<Revision | undefined> {
    const rows = await db
      .select({
        id: schema.revisions.id,
        projectId: schema.revisions.projectId,
        message: schema.revisions.message,
        source: schema.revisions.source,
        createdAt: schema.revisions.createdAt,
        state: schema.revisions.stateJson,
      })
      .from(schema.revisions)
      .innerJoin(schema.projects, eq(schema.revisions.projectId, schema.projects.id))
      .where(
        and(
          eq(schema.revisions.id, revisionId),
          eq(schema.revisions.projectId, projectId),
          eq(schema.projects.userId, userId),
        ),
      )
      .limit(1);
    const row = rows[0];
    if (!row) return undefined;
    return { ...toRevisionSummary(row), state: row.state as ArchState };
  }

  async function addRevisionFor(
    userId: string,
    projectId: string,
    input: { state: ArchState; message?: string; source?: string },
  ): Promise<Revision | undefined> {
    if (!(await getProjectFor(userId, projectId))) return undefined;
    const rows = await db
      .insert(schema.revisions)
      .values({
        projectId,
        stateJson: input.state,
        message: input.message ?? "",
        source: input.source ?? "manual",
      })
      .returning({
        id: schema.revisions.id,
        projectId: schema.revisions.projectId,
        message: schema.revisions.message,
        source: schema.revisions.source,
        createdAt: schema.revisions.createdAt,
        state: schema.revisions.stateJson,
      });
    const row = rows[0];
    if (!row) return undefined;
    // One statement, so the trim never races another writer into a wrong count.
    await client`
      DELETE FROM revisions
       WHERE project_id = ${projectId}
         AND id NOT IN (
           SELECT id FROM revisions
            WHERE project_id = ${projectId}
            ORDER BY created_at DESC
            LIMIT ${maxRevisions}
         )`;
    return { ...toRevisionSummary(row), state: row.state as ArchState };
  }

  function forUser(userId: string): TenantProjectStore {
    const tenantId = userId?.trim();
    if (!tenantId) throw new Error("forUser needs a non-empty user id.");

    return {
      userId: tenantId,

      async createProject(name) {
        const rows = await db
          .insert(schema.projects)
          .values({ userId: tenantId, name })
          .returning({
            id: schema.projects.id,
            name: schema.projects.name,
            createdAt: schema.projects.createdAt,
          });
        const row = rows[0];
        if (!row) throw new Error("createProject inserted no row.");
        return { ...toProject({ ...row, revisionCount: 0 }), revisionCount: 0 };
      },

      async listProjects() {
        const rows = await db
          .select(projectColumns)
          .from(schema.projects)
          .leftJoin(schema.revisions, eq(schema.revisions.projectId, schema.projects.id))
          .where(eq(schema.projects.userId, tenantId))
          .groupBy(schema.projects.id, schema.projects.name, schema.projects.createdAt)
          .orderBy(desc(schema.projects.createdAt));
        return rows.map(toProject);
      },

      getProject(id) {
        return getProjectFor(tenantId, id);
      },

      listRevisions(projectId) {
        return listRevisionsFor(tenantId, projectId);
      },

      getRevision(projectId, revisionId) {
        return getRevisionFor(tenantId, projectId, revisionId);
      },

      addRevision(projectId, input) {
        return addRevisionFor(tenantId, projectId, input);
      },

      async restoreRevision(projectId, revisionId) {
        const revision = await getRevisionFor(tenantId, projectId, revisionId);
        if (!revision) return undefined;
        return addRevisionFor(tenantId, projectId, {
          state: revision.state,
          message: `Restored ${revisionId}`,
          source: "restore",
        });
      },

      async addPackage(input) {
        if (!(await getProjectFor(tenantId, input.projectId))) return undefined;
        const rows = await db
          .insert(schema.packages)
          .values({
            projectId: input.projectId,
            revisionId: input.revisionId ?? null,
            sha256: input.sha256,
            bytes: input.bytes,
          })
          .returning({
            id: schema.packages.id,
            projectId: schema.packages.projectId,
            revisionId: schema.packages.revisionId,
            sha256: schema.packages.sha256,
            bytes: schema.packages.bytes,
            createdAt: schema.packages.createdAt,
          });
        return rows[0] ? toPackage(rows[0]) : undefined;
      },

      async countPackages(projectId) {
        const rows = await db
          .select({ total: sql<number>`cast(count(*) as int)` })
          .from(schema.packages)
          .innerJoin(schema.projects, eq(schema.packages.projectId, schema.projects.id))
          .where(
            and(eq(schema.packages.projectId, projectId), eq(schema.projects.userId, tenantId)),
          );
        return Number(rows[0]?.total ?? 0);
      },
    };
  }

  return {
    mode: "postgres",
    schemaVersion: POSTGRES_SCHEMA_VERSION,
    maxRevisions,
    forUser,
    /**
     * Whether any tenant owns this id. Used only to tell "not yours" (403) from
     * "not there" (404); it returns a boolean and never a row.
     */
    async projectExists(projectId) {
      if (!UUID_PATTERN.test(projectId ?? "")) return false;
      const rows = await db
        .select({ id: schema.projects.id })
        .from(schema.projects)
        .where(eq(schema.projects.id, projectId))
        .limit(1);
      return rows.length > 0;
    },
    async ready() {
      try {
        await client`select 1`;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`Cannot reach the Postgres database (${reason}). Check DATABASE_URL.`);
      }
    },
    async close() {
      await client.end({ timeout: 5 });
    },
  };
}
