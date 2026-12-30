/**
 * Durable reverse job queue (Postgres, migration `0011_jobs.sql`).
 *
 * The queue is a plain SQL surface over an injected executor, so the SQL and
 * the state machine are tested without a server. `createPostgresJobQueue`
 * lazily loads the `postgres` driver, keeping the package entry point free of
 * driver imports.
 *
 * Design:
 * - **Claim** uses `FOR UPDATE SKIP LOCKED`, so N workers never take one row.
 * - **Lease + heartbeat** (`lease_owner`, `lease_expires_at`): a crashed worker
 *   loses its lease and the row is claimable again.
 * - **Retry + backoff**: `fail` requeues with `run_after = now() + backoff` while
 *   `attempts < max_attempts`, then marks the job `error`.
 * - **Idempotency**: a unique `(user_id, idempotency_key)` makes enqueue a
 *   no-op replay that returns the original row.
 */

export type JobQueueState = "queued" | "running" | "done" | "error";

export interface ReverseJobRow {
  id: string;
  userId: string;
  idempotencyKey: string | null;
  payload: Record<string, unknown>;
  state: JobQueueState;
  attempts: number;
  maxAttempts: number;
  runAfter: string;
  leaseOwner: string | null;
  leaseExpiresAt: string | null;
  lastError: string | null;
  events: unknown[];
  createdAt: string;
  updatedAt: string;
}

export interface EnqueueInput {
  userId: string;
  idempotencyKey?: string;
  /** Must not contain an API key; `sanitizeJobPayload` strips secrets. */
  payload: Record<string, unknown>;
  maxAttempts?: number;
}

export interface ReverseJobSummaryRow {
  id: string;
  state: JobQueueState;
  attempts: number;
  createdAt: string;
  finishedAt?: string;
  events: number;
}

/** Runs one parameterized query and returns the rows. */
export type QueryExecutor = (query: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

export interface JobQueue {
  enqueue(input: EnqueueInput): Promise<ReverseJobRow>;
  claim(workerId: string, leaseMs: number): Promise<ReverseJobRow | undefined>;
  heartbeat(id: string, workerId: string, leaseMs: number): Promise<boolean>;
  appendEvent(id: string, workerId: string, event: Record<string, unknown>): Promise<ReverseJobRow | undefined>;
  complete(id: string, workerId: string, state: "done", event: Record<string, unknown>): Promise<ReverseJobRow | undefined>;
  fail(id: string, workerId: string, error: string, backoffMs: number): Promise<ReverseJobRow | undefined>;
  list(userId: string, limit?: number): Promise<ReverseJobSummaryRow[]>;
  /** Exact queued/running count for one user, shared by all instances. */
  countActive(userId: string): Promise<number>;
  get(userId: string, id: string): Promise<ReverseJobRow | undefined>;
}

const COLUMNS = `id, user_id, idempotency_key, payload, state, attempts, max_attempts,
  run_after, lease_owner, lease_expires_at, last_error, events, created_at, updated_at`;

const SECRET_KEYS = new Set(["apiKey", "api_key", "githubToken", "github_token", "password", "secret", "token"]);

/**
 * Copy of a request body safe to persist: secret-like keys are dropped at
 * every depth. A queued job must never write a BYOK key to the database.
 */
export function sanitizeJobPayload(payload: Record<string, unknown>): Record<string, unknown> {
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk);
    if (value && typeof value === "object") {
      const out: Record<string, unknown> = {};
      for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
        if (SECRET_KEYS.has(key)) continue;
        out[key] = walk(entry);
      }
      return out;
    }
    return value;
  };
  return walk(payload) as Record<string, unknown>;
}

function iso(value: unknown): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

function toRow(raw: Record<string, unknown>): ReverseJobRow {
  return {
    id: String(raw.id),
    userId: String(raw.user_id),
    idempotencyKey: raw.idempotency_key == null ? null : String(raw.idempotency_key),
    payload: (raw.payload && typeof raw.payload === "object" ? raw.payload : {}) as Record<string, unknown>,
    state: String(raw.state) as JobQueueState,
    attempts: Number(raw.attempts ?? 0),
    maxAttempts: Number(raw.max_attempts ?? 3),
    runAfter: iso(raw.run_after),
    leaseOwner: raw.lease_owner == null ? null : String(raw.lease_owner),
    leaseExpiresAt: raw.lease_expires_at == null ? null : iso(raw.lease_expires_at),
    lastError: raw.last_error == null ? null : String(raw.last_error),
    events: Array.isArray(raw.events) ? raw.events : [],
    createdAt: iso(raw.created_at),
    updatedAt: iso(raw.updated_at),
  };
}

export function createJobQueue(exec: QueryExecutor): JobQueue {
  return {
    async enqueue(input) {
      const payload = sanitizeJobPayload(input.payload);
      const rows = await exec(
        `insert into reverse_jobs (user_id, idempotency_key, payload, max_attempts)
         values ($1, $2, $3::jsonb, $4)
         on conflict (user_id, idempotency_key) do update set updated_at = reverse_jobs.updated_at
         returning ${COLUMNS}`,
        [input.userId, input.idempotencyKey ?? null, JSON.stringify(payload), Math.max(1, input.maxAttempts ?? 3)],
      );
      return toRow(rows[0]!);
    },

    async claim(workerId, leaseMs) {
      const rows = await exec(
        `with next as (
           select id from reverse_jobs
           where (state = 'queued' and run_after <= now())
              or (state = 'running' and lease_expires_at is not null and lease_expires_at < now())
           order by run_after asc, created_at asc
           for update skip locked
           limit 1
         )
         update reverse_jobs r
         set state = 'running',
             lease_owner = $1,
             lease_expires_at = now() + ($2::int * interval '1 millisecond'),
             attempts = r.attempts + 1,
             updated_at = now()
         from next
         where r.id = next.id
         returning ${COLUMNS.split(", ").map((c) => `r.${c}`).join(", ")}`,
        [workerId, Math.max(1, Math.floor(leaseMs))],
      );
      return rows[0] ? toRow(rows[0]) : undefined;
    },

    async heartbeat(id, workerId, leaseMs) {
      const rows = await exec(
        `update reverse_jobs
         set lease_expires_at = now() + ($3::int * interval '1 millisecond'), updated_at = now()
         where id = $1 and lease_owner = $2 and state = 'running'
         returning id`,
        [id, workerId, Math.max(1, Math.floor(leaseMs))],
      );
      return rows.length > 0;
    },

    async appendEvent(id, workerId, event) {
      const rows = await exec(
        `update reverse_jobs
         set events = events || $3::jsonb, updated_at = now()
         where id = $1 and lease_owner = $2 and state = 'running'
         returning ${COLUMNS}`,
        [id, workerId, JSON.stringify([event])],
      );
      return rows[0] ? toRow(rows[0]) : undefined;
    },

    async complete(id, workerId, state, event) {
      const rows = await exec(
        `update reverse_jobs
         set state = $3, events = events || $4::jsonb, lease_owner = null,
             lease_expires_at = null, updated_at = now()
         where id = $1 and lease_owner = $2 and state = 'running'
         returning ${COLUMNS}`,
        [id, workerId, state, JSON.stringify([event])],
      );
      return rows[0] ? toRow(rows[0]) : undefined;
    },

    async fail(id, workerId, error, backoffMs) {
      const rows = await exec(
        `update reverse_jobs
         set last_error = left($3, 500),
             state = case when attempts < max_attempts then 'queued' else 'error' end,
             run_after = case when attempts < max_attempts
               then now() + ($4::int * interval '1 millisecond') else run_after end,
             lease_owner = null,
             lease_expires_at = null,
             updated_at = now()
         where id = $1 and lease_owner = $2 and state = 'running'
         returning ${COLUMNS}`,
        [id, workerId, error, Math.max(0, Math.floor(backoffMs))],
      );
      return rows[0] ? toRow(rows[0]) : undefined;
    },

    async list(userId, limit = 50) {
      const rows = await exec(
        `select id, state, attempts, created_at, updated_at, events
         from reverse_jobs where user_id = $1
         order by created_at desc
         limit $2`,
        [userId, Math.max(1, Math.min(200, limit))],
      );
      return rows.map((raw) => ({
        id: String(raw.id),
        state: String(raw.state) as JobQueueState,
        attempts: Number(raw.attempts ?? 0),
        createdAt: iso(raw.created_at),
        ...(raw.state === "done" || raw.state === "error" ? { finishedAt: iso(raw.updated_at) } : {}),
        events: Array.isArray(raw.events) ? raw.events.length : 0,
      }));
    },

    async countActive(userId) {
      const rows = await exec(
        `select count(*)::int as active from reverse_jobs where user_id = $1 and state in ('queued', 'running')`,
        [userId],
      );
      return Number(rows[0]?.active ?? 0);
    },

    async get(userId, id) {
      const rows = await exec(`select ${COLUMNS} from reverse_jobs where user_id = $1 and id = $2`, [userId, id]);
      return rows[0] ? toRow(rows[0]) : undefined;
    },
  };
}

export interface PostgresJobQueueOptions {
  /** `APP_DATABASE_URL` (the RLS app role) or the owner URL in tests. */
  connectionString: string;
  max?: number;
}

/** Lazily loads `postgres` and returns a queue over one small pool. */
export function createPostgresJobQueue(options: PostgresJobQueueOptions): JobQueue & { close(): Promise<void> } {
  const connectionString = options.connectionString?.trim();
  if (!connectionString) throw new Error("createPostgresJobQueue needs a connection string; set APP_DATABASE_URL.");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const postgresModule = require("postgres") as typeof import("postgres");
  const client = postgresModule.default(connectionString, { max: options.max ?? 4, connect_timeout: 10 });
  const queue = createJobQueue(async (query, params = []) => {
    const rows = await client.unsafe(query, params as never[]);
    return Array.from(rows) as Record<string, unknown>[];
  });
  return { ...queue, close: () => client.end({ timeout: 5 }) };
}
