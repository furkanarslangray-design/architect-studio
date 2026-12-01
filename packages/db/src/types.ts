/**
 * Shapes the hosted store returns.
 *
 * They mirror `packages/app/src/store.ts` field for field, so a Postgres-backed
 * facade can stand in for the sqlite `ProjectStore` without touching a call
 * site. The only difference is that these methods are async: Postgres.js has no
 * synchronous API, and blocking a request thread is not an option on the hosted
 * deployment.
 */

import type { ArchState } from "@architect-studio/core";

/** The three plans auth, billing and the webhook state machine agree on. */
export type Plan = "free" | "pro" | "team";

/** Cached subscription state of one user; `billing` is the only writer. */
export interface UserBillingState {
  userId: string;
  plan: Plan;
  /** ISO timestamp of the paid period's end, or null for free accounts. */
  planPeriodEnd: string | null;
  /** A cancellation is pending: the plan survives until `planPeriodEnd`. */
  cancelAtPeriodEnd: boolean;
}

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

/**
 * One user's view of the store. Every method is filtered by `userId`; there is
 * deliberately no way to pass a different id in, so a facade obtained with
 * `forUser(a)` cannot reach a row owned by `b`.
 */
export interface TenantProjectStore {
  readonly userId: string;
  createProject(name: string): Promise<Project>;
  listProjects(): Promise<Project[]>;
  getProject(id: string): Promise<Project | undefined>;
  listRevisions(projectId: string): Promise<RevisionSummary[]>;
  getRevision(projectId: string, revisionId: string): Promise<Revision | undefined>;
  addRevision(
    projectId: string,
    input: { state: ArchState; message?: string; source?: string },
  ): Promise<Revision | undefined>;
  restoreRevision(projectId: string, revisionId: string): Promise<Revision | undefined>;
  addPackage(input: {
    projectId: string;
    revisionId?: string;
    sha256: string;
    bytes: number;
  }): Promise<ProjectPackage | undefined>;
  countPackages(projectId: string): Promise<number>;
}

export interface TenantedStore {
  readonly mode: "postgres";
  readonly schemaVersion: number;
  /** Newest revisions kept per project. */
  readonly maxRevisions: number;
  forUser(userId: string): TenantProjectStore;
  /** Fails fast with the driver's message when the database is unreachable. */
  ready(): Promise<void>;
  close(): Promise<void>;
}
