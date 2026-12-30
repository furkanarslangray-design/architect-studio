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
 *    every protected-table query is written inside `withTenant`, so Postgres
 *    itself refuses a row that does not belong to the tenant — a forgotten
 *    `where` clause returns no row instead of another team's row.
 */

import type { ArchState } from "@architect-studio/core";
import { and, desc, eq, sql } from "drizzle-orm";

import * as schema from "./schema";
import { createTenantDatabase, type TenantDatabase } from "./tenant";
import type {
  Project,
  ProjectPackage,
  RevisionSummary,
  TenantedStore,
  TenantProjectStore,
} from "./types";

const DEFAULT_MAX_REVISIONS = 50;
const DEFAULT_POOL_SIZE = 10;

/** Schema version recorded by the committed `drizzle/` migration set. */
export const POSTGRES_SCHEMA_VERSION = 1;

export interface PostgresStoreOptions {
  /** `postgres://user:pass@host:5432/db`; normally `APP_DATABASE_URL`. */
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
    throw new Error("createPostgresStore needs a connection string; set APP_DATABASE_URL.");
  }

  const tenants: TenantDatabase = createTenantDatabase({
    connectionString,
    max: options.max ?? DEFAULT_POOL_SIZE,
    connectTimeoutSeconds: options.connectTimeoutSeconds,
  });

  const maxRevisions = Math.max(1, options.maxRevisions ?? DEFAULT_MAX_REVISIONS);

  const pruneRateLimitHits = async (olderThanMs: number = 10 * 60_000): Promise<number> => {
    const windowAgeMs = Math.max(0, Math.floor(olderThanMs));
    const rows = (await tenants.db.execute(sql`
      delete from rate_limit_hits
       where window_start < now() - (${windowAgeMs}::int * interval '1 millisecond')
      returning key
    `)) as unknown as Array<{ key: string }>;
    return rows.length;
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

  function forUser(userId: string): TenantProjectStore {
    const tenantId = userId?.trim();
    if (!tenantId) throw new Error("forUser needs a non-empty user id.");

    return {
      userId: tenantId,

      async createProject(name) {
        const rows = await tenants.withTenant(tenantId, (tx) =>
          tx
            .insert(schema.projects)
            .values({ userId: tenantId, name })
            .returning({
              id: schema.projects.id,
              name: schema.projects.name,
              createdAt: schema.projects.createdAt,
            }),
        );
        const row = rows[0];
        if (!row) throw new Error("createProject inserted no row.");
        return { ...toProject({ ...row, revisionCount: 0 }), revisionCount: 0 };
      },

      listProjects() {
        return tenants.withTenant(tenantId, async (tx) => {
          const rows = await tx
            .select({
              id: schema.projects.id,
              name: schema.projects.name,
              createdAt: schema.projects.createdAt,
              revisionCount: sql<number>`cast(count(${schema.revisions.id}) as int)`,
            })
            .from(schema.projects)
            .leftJoin(schema.revisions, eq(schema.revisions.projectId, schema.projects.id))
            .where(eq(schema.projects.userId, tenantId))
            .groupBy(schema.projects.id, schema.projects.name, schema.projects.createdAt)
            .orderBy(desc(schema.projects.createdAt));
          return rows.map(toProject);
        });
      },

      getProject(id) {
        return tenants.withTenant(tenantId, async (tx) => {
          const rows = await tx
            .select({
              id: schema.projects.id,
              name: schema.projects.name,
              createdAt: schema.projects.createdAt,
              revisionCount: sql<number>`cast(count(${schema.revisions.id}) as int)`,
            })
            .from(schema.projects)
            .leftJoin(schema.revisions, eq(schema.revisions.projectId, schema.projects.id))
            .where(and(eq(schema.projects.id, id), eq(schema.projects.userId, tenantId)))
            .groupBy(schema.projects.id, schema.projects.name, schema.projects.createdAt)
            .limit(1);
          return rows[0] ? toProject(rows[0]) : undefined;
        });
      },

      renameProject(id, name) {
        return tenants.withTenant(tenantId, async (tx) => {
          const rows = await tx
            .update(schema.projects)
            .set({ name })
            .where(and(eq(schema.projects.id, id), eq(schema.projects.userId, tenantId)))
            .returning({
              id: schema.projects.id,
              name: schema.projects.name,
              createdAt: schema.projects.createdAt,
            });
          const row = rows[0];
          if (!row) return undefined;
          const counts = await tx
            .select({ revisionCount: sql<number>`cast(count(${schema.revisions.id}) as int)` })
            .from(schema.revisions)
            .where(eq(schema.revisions.projectId, id));
          return toProject({ ...row, revisionCount: counts[0]?.revisionCount ?? 0 });
        });
      },

      deleteProject(id) {
        return tenants.withTenant(tenantId, async (tx) => {
          const rows = await tx
            .delete(schema.projects)
            .where(and(eq(schema.projects.id, id), eq(schema.projects.userId, tenantId)))
            .returning({ id: schema.projects.id });
          return rows.length > 0;
        });
      },

      listRevisions(projectId) {
        return tenants.withTenant(tenantId, async (tx) => {
          const rows = await tx
            .select({
              id: schema.revisions.id,
              projectId: schema.revisions.projectId,
              message: schema.revisions.message,
              source: schema.revisions.source,
              createdAt: schema.revisions.createdAt,
            })
            .from(schema.revisions)
            .innerJoin(schema.projects, eq(schema.revisions.projectId, schema.projects.id))
            .where(and(eq(schema.revisions.projectId, projectId), eq(schema.projects.userId, tenantId)))
            .orderBy(desc(schema.revisions.createdAt));
          return rows.map(toRevisionSummary);
        });
      },

      getRevision(projectId, revisionId) {
        return tenants.withTenant(tenantId, async (tx) => {
          const rows = await tx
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
                eq(schema.projects.userId, tenantId),
              ),
            )
            .limit(1);
          const row = rows[0];
          if (!row) return undefined;
          return { ...toRevisionSummary(row), state: row.state as ArchState };
        });
      },

      addRevision(projectId, input) {
        return tenants.withTenant(tenantId, async (tx) => {
          const owned = await tx
            .select({ id: schema.projects.id })
            .from(schema.projects)
            .where(and(eq(schema.projects.id, projectId), eq(schema.projects.userId, tenantId)))
            .limit(1);
          if (owned.length === 0) return undefined;

          const rows = await tx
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
          await tx.execute(sql`
            DELETE FROM revisions
             WHERE project_id = ${projectId}
               AND id NOT IN (
                 SELECT id FROM revisions
                  WHERE project_id = ${projectId}
                  ORDER BY created_at DESC
                  LIMIT ${maxRevisions}
               )`);
          return { ...toRevisionSummary(row), state: row.state as ArchState };
        });
      },

      restoreRevision(projectId, revisionId) {
        return tenants.withTenant(tenantId, async (tx) => {
          const insertRevision = async (state: ArchState, message: string, source: string) => {
            const rows = await tx
              .insert(schema.revisions)
              .values({ projectId, stateJson: state, message, source })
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
            await tx.execute(sql`
              DELETE FROM revisions
               WHERE project_id = ${projectId}
                 AND id NOT IN (
                   SELECT id FROM revisions
                    WHERE project_id = ${projectId}
                    ORDER BY created_at DESC
                    LIMIT ${maxRevisions}
                 )`);
            return { ...toRevisionSummary(row), state: row.state as ArchState };
          };

          const rows = await tx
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
                eq(schema.projects.userId, tenantId),
              ),
            )
            .limit(1);
          const row = rows[0];
          if (!row) return undefined;
          return insertRevision(row.state as ArchState, `Restored ${revisionId}`, "restore");
        });
      },

      addPackage(input) {
        return tenants.withTenant(tenantId, async (tx) => {
          const owned = await tx
            .select({ id: schema.projects.id })
            .from(schema.projects)
            .where(and(eq(schema.projects.id, input.projectId), eq(schema.projects.userId, tenantId)))
            .limit(1);
          if (owned.length === 0) return undefined;

          const rows = await tx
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
        });
      },

      countPackages(projectId) {
        return tenants.withTenant(tenantId, async (tx) => {
          const rows = await tx
            .select({ total: sql<number>`cast(count(*) as int)` })
            .from(schema.packages)
            .innerJoin(schema.projects, eq(schema.packages.projectId, schema.projects.id))
            .where(and(eq(schema.packages.projectId, projectId), eq(schema.projects.userId, tenantId)));
          return Number(rows[0]?.total ?? 0);
        });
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
     * "not there" (404); the policy-protected table itself stays unreadable, and
     * the function returns a single uuid and never a row.
     */
    async projectExists(projectId) {
      if (!UUID_PATTERN.test(projectId ?? "")) return false;
      const rows = (await tenants.db.execute(
        sql`select public.project_tenant(${projectId}) as tenant`,
      )) as unknown as Array<{ tenant: string | null }>;
      return Boolean(rows[0]?.tenant);
    },

    /**
     * One row per key and minute, incremented in the database. Two instances
     * therefore share one counter; an in-process map would let each spend the
     * whole limit. The window is fixed rather than sliding: one atomic upsert
     * per request, which Postgres can do, instead of a read-modify-write.
     */
    async rateLimit(key, limit, windowMs) {
      if (!Number.isFinite(limit) || limit <= 0) return { allowed: true, retryAfterMs: 0 };
      const seconds = Math.max(1, Math.round(windowMs / 1000));
      const rows = (await tenants.db.execute(sql`
        insert into rate_limit_hits (key, window_start, hits)
        values (${key}, to_timestamp(floor(extract(epoch from now()) / ${seconds}) * ${seconds}), 1)
        on conflict (key, window_start) do update set hits = rate_limit_hits.hits + 1
        returning hits,
          extract(epoch from window_start + make_interval(secs => ${seconds}))::double precision as reset_epoch
      `)) as unknown as Array<{ hits: number | string; reset_epoch: number | string }>;
      const row = rows[0];
      if (!row) return { allowed: true, retryAfterMs: 0 };
      // One request in two hundred sweeps finished windows; the server also
      // calls `pruneRateLimitHits` on a timer so idle windows cannot pile up.
      if (Number(row.hits) % 200 === 0) {
        void pruneRateLimitHits().catch(() => undefined);
      }
      return {
        allowed: Number(row.hits) <= limit,
        retryAfterMs: Math.max(0, Number(row.reset_epoch) * 1000 - Date.now()),
      };
    },
    pruneRateLimitHits,
    ready: () => tenants.ready(),
    close: () => tenants.close(),
  };
}
