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

/**
 * Every plan the product sells, in upgrade order.
 *
 * This array is the single source: the `Plan` type is derived from it, the quota
 * table and `upgradeFor` walk it, and the documentation table is checked against
 * it. A new plan is one entry here plus its row in `DEFAULT_QUOTAS`.
 */
export const PLANS = ["free", "pro", "team", "startup", "business"] as const;

export type Plan = (typeof PLANS)[number];

/** True for a known plan id; a stored `byok`/`managed` row is not one. */
export function isPlan(value: unknown): value is Plan {
  return typeof value === "string" && (PLANS as readonly string[]).includes(value);
}

/** A stored plan string that no longer exists; refused, never read as `free`. */
export class UnknownPlanError extends Error {
  constructor(readonly value: unknown) {
    super(`Unknown plan ${JSON.stringify(value)}. Known plans: ${PLANS.join(", ")}.`);
    this.name = "UnknownPlanError";
  }
}

/**
 * The only conversion from a stored or caller-supplied string to a `Plan`.
 *
 * Retirement is loud on purpose: silently falling back to `free` would hide a
 * billing row that no plan owns.
 */
export function parsePlan(value: unknown): Plan {
  if (isPlan(value)) return value;
  throw new UnknownPlanError(value);
}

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
  renameProject(id: string, name: string): Promise<Project | undefined>;
  deleteProject(id: string): Promise<boolean>;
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

/** One shared rate limit answer: allowed, and how long until the window resets. */
export interface RateLimitDecision {
  allowed: boolean;
  retryAfterMs: number;
}

export interface TenantedStore {
  readonly mode: "postgres";
  readonly schemaVersion: number;
  /** Newest revisions kept per project. */
  readonly maxRevisions: number;
  forUser(userId: string): TenantProjectStore;
  /** True when any tenant owns the id; never returns the row itself. */
  projectExists(projectId: string): Promise<boolean>;
  /**
   * Counts one request in a table every instance shares, so two processes
   * cannot each spend the whole limit. Fixed one-minute window.
   */
  rateLimit(key: string, limit: number, windowMs: number): Promise<RateLimitDecision>;
  /** Removes finished rate-limit windows; called periodically and on demand. */
  pruneRateLimitHits(olderThanMs?: number): Promise<number>;
  /** Fails fast with the driver's message when the database is unreachable. */
  ready(): Promise<void>;
  close(): Promise<void>;
}
