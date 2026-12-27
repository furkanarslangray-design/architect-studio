import { z } from "zod";

/**
 * HTTP and MCP contract for the API.
 *
 * The schemas are the machine-readable half of the contract: the contract tests
 * validate real responses against them, so a route cannot drift from its
 * documented shape. `passthrough()` keeps additive fields legal; only required
 * fields are enforced.
 */

export const ENDPOINTS = [
  { method: "POST", path: "/mcp" },
  { method: "GET", path: "/api/health" },
  { method: "GET", path: "/api/version" },
  { method: "GET", path: "/api/docs" },
  { method: "POST", path: "/api/guest/session" },
  { method: "GET", path: "/api/i18n" },
  { method: "GET", path: "/api/sandboxes" },
  { method: "GET", path: "/api/rea" },
  { method: "POST", path: "/api/preview" },
  { method: "POST", path: "/api/generate" },
  { method: "POST", path: "/api/chat" },
  { method: "POST", path: "/api/reverse" },
  { method: "POST", path: "/api/reverse/jobs" },
  { method: "GET", path: "/api/reverse/jobs" },
  { method: "GET", path: "/api/projects" },
  { method: "POST", path: "/api/projects" },
  { method: "GET", path: "/api/workspaces" },
  { method: "POST", path: "/api/workspaces" },
  { method: "POST", path: "/api/sandbox" },
  { method: "GET", path: "/api/me" },
  { method: "GET", path: "/api/credits" },
  { method: "GET", path: "/api/quota" },
  { method: "GET", path: "/api/keys" },
  { method: "POST", path: "/api/keys" },
  { method: "GET", path: "/api/settings/profile" },
  { method: "PATCH", path: "/api/settings/profile" },
  { method: "GET", path: "/api/settings/sessions" },
  { method: "POST", path: "/api/settings/sessions/revoke-others" },
  { method: "POST", path: "/api/trial" },
  { method: "POST", path: "/api/billing/checkout" },
  { method: "POST", path: "/api/auth/register" },
  { method: "POST", path: "/api/auth/login" },
  { method: "POST", path: "/api/auth/logout" },
] as const;

export const ERROR_CODES = [
  "invalid_idea",
  "invalid_state",
  "invalid_name",
  "empty_message",
  "invalid_json",
  "invalid_path",
  "path_not_allowed",
  "reverse_disabled",
  "reverse_busy",
  "reverse_timeout",
  "invalid_sandbox",
  "sandbox_failed",
  "sandbox_unavailable",
  "invalid_package_manager",
  "invalid_test_runner",
  "unsupported_runtime",
  "not_found",
  "payload_too_large",
  "rate_limited",
  "internal_error",
  "llm_failed",
] as const;

export const errorEnvelopeSchema = z
  .object({
    error: z.string().min(1),
    code: z.string().min(1),
    details: z.unknown().optional(),
    detail: z.string().optional(),
  })
  .passthrough();

// --- ArchState ------------------------------------------------------------

export const archNodeSchema = z
  .object({
    id: z.string().min(1),
    kind: z.string().min(1),
    name: z.string().min(1),
    props: z.record(z.string(), z.unknown()).default({}),
  })
  .passthrough();

export const archEdgeSchema = z
  .object({
    id: z.string().min(1),
    from: z.string().min(1),
    to: z.string().min(1),
    protocol: z.string().min(1),
  })
  .passthrough();

export const decisionSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    context: z.string(),
    decision: z.string().min(1),
    alternatives: z.array(z.string()),
  })
  .passthrough();

export const entityFieldSchema = z
  .object({
    name: z.string().min(1),
    type: z.string().min(1),
    required: z.boolean(),
    unique: z.boolean().optional(),
    primary: z.boolean().optional(),
  })
  .passthrough();

export const entitySchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    fields: z.array(entityFieldSchema).min(1),
    relations: z.array(z.object({ target: z.string().min(1) }).passthrough()).optional(),
    serviceId: z.string().optional(),
    databaseId: z.string().optional(),
  })
  .passthrough();

export const archStateSchema = z
  .object({
    version: z.number().int().positive(),
    nodes: z.array(archNodeSchema).min(1),
    edges: z.array(archEdgeSchema),
    decisions: z.array(decisionSchema),
    entities: z.array(entitySchema),
  })
  .passthrough();

// --- GET endpoints --------------------------------------------------------

export const healthSchema = z.object({ ok: z.literal(true), version: z.string().min(1) });

/** `GET /api/credits`: credit balance beside the monthly quota. */
export const creditsSchema = z.object({ balance: z.number().int().nonnegative() }).passthrough();

/** Settings: profile, API keys and browser sessions. */
export const profileSchema = z.object({
  id: z.string().min(1),
  name: z.string().nullable(),
  email: z.string().nullable(),
  plan: z.string().min(1),
  locale: z.string().min(2).optional(),
});
export const profileResponseSchema = z.object({ profile: profileSchema });
export const profileUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(80).nullable().optional(),
    email: z.string().min(3).max(254).optional(),
    locale: z.enum(["tr", "en", "de", "es", "fr", "pt", "ja", "zh"]).optional(),
  })
  .refine(
    (value) => value.name !== undefined || value.email !== undefined || value.locale !== undefined,
    { message: "name, email or locale is required" },
  );

export const apiKeySchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  prefix: z.string().min(1),
  createdAt: z.string().min(1),
  lastUsedAt: z.string().min(1).nullable(),
  revokedAt: z.string().min(1).nullable(),
});
export const apiKeyCreateSchema = z.object({ name: z.string().trim().max(80).optional() });
export const apiKeysResponseSchema = z.object({ keys: z.array(apiKeySchema) });
export const apiKeyCreatedSchema = z.object({
  token: z.string().min(1),
  key: apiKeySchema,
});

export const sessionSummarySchema = z.object({
  id: z.string().min(1),
  createdAt: z.string().min(1),
  expiresAt: z.string().min(1),
  revokedAt: z.string().min(1).nullable(),
  current: z.boolean(),
});
export const sessionsResponseSchema = z.object({ sessions: z.array(sessionSummarySchema) });
export const sessionRevokedSchema = z.object({ revoked: z.literal(true), sessionId: z.string().min(1) });
export const sessionsRevokedSchema = z.object({ revoked: z.number().int().nonnegative() });

export const quotaActionSchema = z.object({
  limit: z.number().int().nonnegative(),
  used: z.number().int().nonnegative(),
  remaining: z.number().int().nonnegative(),
});

export const quotaResponseSchema = z.object({
  plan: z.string().min(1),
  period: z.object({ start: z.string().min(1), end: z.string().min(1) }),
  resetsAt: z.string().min(1),
  quota: z.object({
    generate: quotaActionSchema,
    chat: quotaActionSchema,
    reverse: quotaActionSchema,
    sandbox: quotaActionSchema,
  }),
  credits: z.object({ balance: z.number().int().nonnegative() }),
  usage: z.object({
    daily: z.object({ used: z.number().int().nonnegative(), since: z.string().min(1) }),
    weekly: z.object({ used: z.number().int().nonnegative(), since: z.string().min(1) }),
  }),
});

export const localeSchema = z
  .object({ id: z.string().min(2), label: z.string().min(1) })
  .passthrough();

export const versionSchema = z
  .object({
    name: z.literal("architect-studio"),
    version: z.string().min(1),
    tokenizer: z.string().min(1),
    locales: z.array(localeSchema).min(1),
  })
  .passthrough();

export const i18nSchema = z
  .object({
    locale: z.string().min(2),
    defaultLocale: z.string().min(2),
    locales: z.array(localeSchema).min(1),
    messages: z.record(z.string(), z.string()),
  })
  .passthrough();

export const sandboxAvailabilitySchema = z
  .object({
    id: z.string().min(1),
    available: z.boolean(),
    isolation: z.string().min(1),
    version: z.string().optional(),
    reason: z.string().optional(),
  })
  .passthrough();

export const sandboxesSchema = z.object({ sandboxes: z.array(sandboxAvailabilitySchema).min(1) });

export const reaDetectionSchema = z
  .object({
    available: z.boolean(),
    engine: z.enum(["rea", "rea-agents", "static"]),
    binary: z.string().optional(),
    version: z.string().optional(),
    reason: z.string().optional(),
    modes: z.array(z.string()),
  })
  .passthrough();

export const reaSchema = z.object({ detection: reaDetectionSchema });

// --- POST /api/preview, /api/generate, /api/chat --------------------------

export const metricSchema = z
  .object({
    name: z.string().min(1),
    value: z.number(),
    target: z.string().min(1),
    pass: z.boolean(),
  })
  .passthrough();

export const taskSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    dependsOn: z.array(z.string()),
    // Packets carry a string group id (`wave-0`), which the UI groups by.
    wave: z.string().min(1),
    files: z.array(z.string()),
    tokens: z.number(),
    entities: z.array(z.string()),
  })
  .passthrough();

export const validationSchema = z
  .object({
    ok: z.boolean(),
    passRate: z.number(),
    unresolvedRefs: z.number(),
    deterministicCoverage: z.number(),
    checksRun: z.number(),
    issues: z.array(z.object({ file: z.string(), message: z.string() }).passthrough()),
  })
  .passthrough();

export const previewSummarySchema = z
  .object({
    nodes: z.number().int().nonnegative(),
    edges: z.number().int().nonnegative(),
    entities: z.number().int().nonnegative(),
    decisions: z.number().int().nonnegative(),
    tasks: z.number().int().nonnegative(),
    waves: z.number().int().nonnegative(),
    tokenizer: z.string().min(1),
  })
  .passthrough();

export const sandboxSummarySchema = z
  .object({
    requested: z.string().min(1),
    resolved: z.string().min(1),
    fallback: z.boolean(),
    drivers: z.array(sandboxAvailabilitySchema),
  })
  .passthrough();

export const previewResponseSchema = z
  .object({
    locale: z.string().min(2),
    state: archStateSchema,
    /** Present when the request state was migrated (e.g. a versionless legacy state). */
    stateWarnings: z.array(z.string().min(1)).min(1).optional(),
    diagram: z.string().min(1),
    files: z.record(z.string(), z.string()),
    summary: previewSummarySchema,
    tasks: z.array(taskSchema),
    metrics: z.array(metricSchema).min(1),
    validation: validationSchema,
    artifacts: z.array(z.string()).min(1),
    sandbox: sandboxSummarySchema.optional(),
    research: z
      .object({ provider: z.string(), query: z.string(), results: z.array(z.unknown()) })
      .passthrough()
      .optional(),
    searchNote: z.string().optional(),
  })
  .passthrough();

export const chatChangeSchema = z
  .object({
    type: z.enum(["node", "edge", "entity", "field"]),
    action: z.enum(["added", "removed", "updated"]),
    target: z.string().min(1),
    detail: z.string(),
  })
  .passthrough();

export const chatResponseSchema = previewResponseSchema.extend({
  chat: z
    .object({
      reply: z.string().min(1),
      changes: z.array(chatChangeSchema),
      source: z.enum(["deterministic", "llm"]),
      intent: z.string().min(1),
      notes: z.array(z.string()),
    })
    .passthrough(),
});

/** `/api/generate` streams a ZIP; the metadata lives in headers (spec §4). */
export const generateHeadersSchema = z
  .object({
    "content-type": z.literal("application/zip"),
    "content-length": z.string().regex(/^\d+$/),
    "x-validation": z.enum(["ok", "failed"]),
    "x-task-count": z.string().regex(/^\d+$/),
    "x-entities": z.string().regex(/^\d+$/),
    "x-tokenizer": z.string().min(1),
    "x-locale": z.string().min(2),
  })
  .passthrough();

// --- POST /api/reverse, /api/sandbox --------------------------------------

export const reverseFindingSchema = z
  .object({
    kind: z.string().min(1),
    source: z.string().min(1),
    detail: z.string(),
  })
  .passthrough();

export const reaFindingSchema = z
  .object({
    id: z.string().min(1),
    category: z.string().min(1),
    title: z.string().min(1),
    detail: z.string(),
    confidence: z.number().min(0).max(1),
    evidence: z.array(
      z
        .object({
          source: z.string().min(1),
          path: z.string().optional(),
          line: z.number().optional(),
          snippet: z.string().optional(),
        })
        .passthrough(),
    ),
  })
  .passthrough();

export const reverseResponseSchema = z
  .object({
    summary: z.string().min(1),
    root: z.string().min(1),
    state: archStateSchema,
    findings: z.array(reverseFindingSchema),
    warnings: z.array(z.string()),
    scannedFiles: z.number().int().nonnegative(),
    /** True when the response was served from the content-hash cache. */
    cacheHit: z.boolean(),
    rea: z
      .object({
        engine: z.enum(["rea", "rea-agents", "static"]),
        detection: reaDetectionSchema,
        scannedArtifacts: z.number().int().nonnegative(),
        warnings: z.array(z.string()),
        findings: z.array(reaFindingSchema),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export const reverseJobEventSchema = z
  .object({
    seq: z.number().int().positive(),
    type: z.enum(["scan", "rea", "merge", "validate", "done", "error"]),
    at: z.string().min(1),
    message: z.string().optional(),
    payload: z.unknown().optional(),
  })
  .passthrough();

export const projectSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    createdAt: z.string().min(1),
    revisionCount: z.number().int().nonnegative(),
  })
  .passthrough();

export const revisionSummarySchema = z
  .object({
    id: z.string().min(1),
    projectId: z.string().min(1),
    message: z.string(),
    source: z.string().min(1),
    createdAt: z.string().min(1),
  })
  .passthrough();

export const revisionSchema = revisionSummarySchema.extend({ state: archStateSchema });

export const projectsResponseSchema = z.object({
  projects: z.array(projectSchema),
  /** `file` when `ARCHITECT_DB` opened, `memory` otherwise, `postgres` with DATABASE_URL. */
  mode: z.enum(["file", "memory", "postgres"]),
});

export const projectDetailSchema = z.object({
  project: projectSchema,
  revisions: z.array(revisionSummarySchema),
  packages: z.number().int().nonnegative(),
});

export const workspaceNameSchema = z.string().trim().min(1).max(80);
export const workspaceWriteSchema = z.object({ name: workspaceNameSchema });

export const workspacesResponseSchema = z.object({
  workspaces: z.array(projectSchema),
  count: z.number().int().nonnegative(),
  empty: z.boolean(),
  mode: z.enum(["file", "memory", "postgres"]),
});

export const workspaceResponseSchema = z.object({ workspace: projectSchema });
export const workspaceDetailSchema = z.object({
  workspace: projectSchema,
  revisions: z.array(revisionSummarySchema),
  packages: z.number().int().nonnegative(),
});
export const workspaceDeletedSchema = z.object({ deleted: z.literal(true), workspaceId: z.string().min(1) });

export const revisionResponseSchema = z.object({
  revision: revisionSchema,
  stateWarnings: z.array(z.string().min(1)).min(1).optional(),
  restoredFrom: z.string().min(1).optional(),
});

/**
 * BYOK model endpoint accepted on `/api/chat`, `/api/generate`, `/api/preview`
 * and `/api/reverse*`: an http(s) URL on port 80/443 with no embedded
 * credentials. Host allowlist and private-network checks run in the prompt
 * gateway (`packages/core/src/prompt.ts`).
 */
export const modelBaseUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2_000)
  .refine(
    (value) => {
      try {
        const url = new URL(value);
        return (
          (url.protocol === "https:" || url.protocol === "http:") &&
          !url.username &&
          !url.password &&
          (url.port === "" || url.port === "80" || url.port === "443")
        );
      } catch {
        return false;
      }
    },
    { message: "baseUrl must be an http(s) URL on port 80/443 without credentials" },
  );

/** `PUT /api/projects/{id}/canvas`: optimistic concurrency uses the last revision id. */
export const canvasSaveRequestSchema = z.object({
  state: z.unknown(),
  version: z.string().min(1).nullable(),
  message: z.string().max(500).optional(),
  source: z.string().min(1).max(40).optional(),
});

export const canvasResponseSchema = z.object({
  project: projectSchema,
  version: z.string().min(1).nullable(),
  revisionId: z.string().min(1).nullable(),
  state: archStateSchema.nullable(),
  revisions: z.array(revisionSummarySchema),
  packages: z.number().int().nonnegative(),
});

export const canvasSaveResponseSchema = z.object({
  revision: revisionSchema,
  version: z.string().min(1),
  revisionId: z.string().min(1),
  stateWarnings: z.array(z.string().min(1)).min(1).optional(),
  droppedEdges: z.number().int().nonnegative().optional(),
});

export const versionConflictSchema = z.object({
  error: z.string().min(1),
  code: z.literal("version_conflict"),
  currentVersion: z.string().min(1).nullable(),
  currentRevisionId: z.string().min(1).nullable(),
  currentState: archStateSchema.nullable(),
});

export const reverseJobCreatedSchema = z
  .object({ jobId: z.string().min(1), status: z.string().min(1), events: z.string().min(1) })
  .passthrough();

export const reverseJobStatusSchema = z
  .object({
    jobId: z.string().min(1),
    state: z.enum(["running", "done", "error"]),
    createdAt: z.string().min(1),
    events: z.array(reverseJobEventSchema).min(1),
  })
  .passthrough();

export const sandboxResponseSchema = z
  .object({
    driver: z.string().min(1),
    isolation: z.string().min(1),
    exitCode: z.number().int().nullable(),
    stdout: z.string(),
    stderr: z.string(),
    durationMs: z.number().nonnegative(),
    timedOut: z.boolean(),
    command: z.string().min(1),
    // The built-in temp-dir driver runs in-place, so the path can be empty.
    workspace: z.string(),
    resolved: z.string().min(1),
    requested: z.string().min(1),
    fallback: z.boolean(),
    files: z.number().int().nonnegative(),
    validation: validationSchema,
  })
  .passthrough();
