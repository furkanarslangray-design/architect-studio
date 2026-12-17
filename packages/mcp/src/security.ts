import { lstatSync, realpathSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, sep } from "node:path";
import { z } from "zod";

/**
 * Security boundary for the MCP stdio server.
 *
 * The server is usually launched by an editor/agent, so a tool call arrives
 * without a human in the loop. Every handler therefore validates its input with
 * a strict schema, refuses paths outside an allowlist, and returns errors that
 * never disclose stack traces, absolute internal paths or environment values.
 */

export const LIMITS = {
  ideaChars: 20_000,
  messageChars: 4_000,
  localeChars: 8,
  pathChars: 4_096,
  maxFiles: 5_000,
  maxDepth: 16,
  stateBytes: 2 * 1024 * 1024,
  filesBytes: 5 * 1024 * 1024,
  fileCount: 2_000,
  outputBytes: 64 * 1024 * 1024,
  previewTimeoutMs: 30_000,
  generateTimeoutMs: 120_000,
  reverseTimeoutMs: 30_000,
  /** Expensive tools (reverse scans, package builds) run this many at once. */
  maxConcurrentTools: 2,
} as const;

/** Directories a reverse scan or a ZIP write may never touch. */
const DENIED_PREFIXES = [
  "/etc",
  "/proc",
  "/sys",
  "/dev",
  "/boot",
  "/root",
  "/var/lib",
  "/var/run",
];

const DENIED_NAMES = new Set([".ssh", ".aws", ".gnupg", ".kube", ".docker", ".env", ".git"]);

export type ToolErrorCode =
  | "invalid_input"
  | "path_not_allowed"
  | "too_large"
  | "timeout"
  | "tool_failed";

export class McpToolError extends Error {
  constructor(
    readonly code: ToolErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "McpToolError";
  }
}

/** Safe, structured failure payload: no stack, no internal paths. */
export function safeFailure(error: unknown): { isError: true; content: Array<{ type: "text"; text: string }> } {
  const code: ToolErrorCode = error instanceof McpToolError ? error.code : "tool_failed";
  const message =
    error instanceof McpToolError
      ? error.message
      : "The tool failed. Check the inputs and the server diagnostics (stderr).";
  return {
    isError: true,
    content: [
      {
        type: "text",
        text: JSON.stringify({ error: code, message }, null, 2),
      },
    ],
  };
}

export function boundedText(label: string, max: number) {
  return z
    .string()
    .min(1, `${label} must not be empty`)
    .max(max, `${label} must be at most ${max} characters`)
    .refine((value) => !value.includes("\u0000"), `${label} must not contain null bytes`);
}

const boundedState = z
  .unknown()
  .refine((value) => value !== undefined, "state must be defined")
  .refine((value) => {
    try {
      return Buffer.byteLength(JSON.stringify(value), "utf8") <= LIMITS.stateBytes;
    } catch {
      return false;
    }
  }, `state must serialise to at most ${LIMITS.stateBytes} bytes`);

const filesMap = z
  .record(z.string().max(1_024), z.string())
  .refine((value) => Object.keys(value).length <= LIMITS.fileCount, `files may contain at most ${LIMITS.fileCount} entries`)
  .refine(
    (value) => Object.values(value).reduce((total, item) => total + Buffer.byteLength(item, "utf8"), 0) <= LIMITS.filesBytes,
    `files may total at most ${LIMITS.filesBytes} bytes`,
  );

const runtime = {
  demo: z.boolean().optional(),
  locale: boundedText("locale", LIMITS.localeChars).optional(),
  apiKey: z.string().max(4_096).optional(),
  baseUrl: z.string().max(2_048).optional(),
  model: z.string().max(200).optional(),
  webSearch: z.boolean().optional(),
};

export const generateInputSchema = z
  .object({
    idea: boundedText("idea", LIMITS.ideaChars).optional(),
    state: boundedState.optional(),
    ...runtime,
    packageManager: z.enum(["pnpm", "npm", "yarn", "bun"]).optional(),
    testRunner: z.enum(["vitest", "jest", "node"]).optional(),
    outputPath: boundedText("outputPath", LIMITS.pathChars).optional(),
  })
  .strict();

export const previewInputSchema = z
  .object({
    idea: boundedText("idea", LIMITS.ideaChars).optional(),
    state: boundedState.optional(),
    ...runtime,
    includeFiles: z.boolean().optional(),
  })
  .strict();

export const validateInputSchema = z
  .object({
    files: filesMap.optional(),
    state: boundedState.optional(),
    locale: boundedText("locale", LIMITS.localeChars).optional(),
  })
  .strict();

export const reverseInputSchema = z
  .object({
    path: boundedText("path", LIMITS.pathChars),
    maxFiles: z.number().int().positive().max(LIMITS.maxFiles).optional(),
    maxDepth: z.number().int().positive().max(LIMITS.maxDepth).optional(),
    useRea: z.boolean().optional(),
  })
  .strict();

export function parseStrict<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new McpToolError("invalid_input", "Tool arguments must be a JSON object.");
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.join(".") || "arguments";
    throw new McpToolError("invalid_input", `${where}: ${issue?.message ?? "invalid input"}`);
  }
  return parsed.data as z.infer<T>;
}

function within(root: string, target: string): boolean {
  return target === root || target.startsWith(root.endsWith(sep) ? root : root + sep);
}

function isDenied(absolutePath: string): boolean {
  if (DENIED_PREFIXES.some((prefix) => within(prefix, absolutePath))) return true;
  return absolutePath
    .split(sep)
    .filter(Boolean)
    .some((segment) => DENIED_NAMES.has(segment));
}

/** Roots the reverse tool may read; `REVERSE_ROOTS` wins, cwd is the default. */
export function reverseRoots(): string[] {
  const configured = (process.env.REVERSE_ROOTS ?? "")
    .split(process.platform === "win32" ? ";" : ":")
    .map((entry) => entry.trim())
    .filter(Boolean);
  const roots = configured.length > 0 ? configured : [process.cwd()];
  return roots.map((root) => {
    try {
      return realpathSync(resolve(root));
    } catch {
      return resolve(root);
    }
  });
}

/**
 * Resolves a user-supplied repository path and proves that the real target (symlinks
 * included) stays inside an allowlisted root and outside sensitive directories.
 */
export function resolveReversePath(input: string): string {
  if (input.includes("\u0000")) {
    throw new McpToolError("invalid_input", "path must not contain null bytes.");
  }
  const absolute = resolve(input);
  assertNoSymlinks(absolute);
  let real: string;
  try {
    real = realpathSync(absolute);
  } catch {
    throw new McpToolError("path_not_allowed", "The repository path does not exist or is not readable.");
  }
  let isDirectory = false;
  try {
    isDirectory = statSync(real).isDirectory();
  } catch {
    isDirectory = false;
  }
  if (!isDirectory) {
    throw new McpToolError("path_not_allowed", "The repository path must be a directory.");
  }
  if (isDenied(real)) {
    throw new McpToolError("path_not_allowed", "That directory is not readable through the MCP server.");
  }
  const roots = reverseRoots();
  if (!roots.some((root) => within(root, real))) {
    throw new McpToolError(
      "path_not_allowed",
      "The repository path is outside the allowed roots. Set REVERSE_ROOTS to allow it.",
    );
  }
  return real;
}

/** ZIP output must stay inside the working directory and outside secrets. */
export function resolveOutputPath(input: string | undefined): string {
  const cwd = realpathSync(process.cwd());
  const target = resolve(cwd, input ?? "out/agent-package.zip");
  // Writes are limited to the project and the OS temp directory: both are
  // bounded, and neither can overwrite unrelated user data by accident.
  const allowed = [cwd, realpathSync(tmpdir())];
  if (!allowed.some((root) => within(root, target)) || isDenied(target)) {
    throw new McpToolError("path_not_allowed", "outputPath must stay inside the working directory.");
  }
  if (/\.env(\.|$)/.test(target)) {
    throw new McpToolError("path_not_allowed", "outputPath must not point at an environment file.");
  }
  return target;
}

/**
 * FIFO limiter for expensive work: callers wait their turn instead of failing,
 * and their own timeout still applies while queued.
 */
export function createConcurrencyLimiter(max: number): <T>(task: () => Promise<T>) => Promise<T> {
  const limit = Math.max(1, Math.floor(max));
  let active = 0;
  const waiting: Array<() => void> = [];

  const release = (): void => {
    active -= 1;
    const next = waiting.shift();
    if (next) next();
  };

  return async <T>(task: () => Promise<T>): Promise<T> => {
    if (active >= limit) await new Promise<void>((resolve) => waiting.push(resolve));
    active += 1;
    try {
      return await task();
    } finally {
      release();
    }
  };
}

/**
 * A symlink is an indirection the caller did not name: refuse it instead of
 * following it, so a link inside an allowlisted root cannot reach outside.
 */
function assertNoSymlinks(absolute: string): void {
  const parts = resolve(absolute).split(sep).filter(Boolean);
  let current: string = sep;
  for (const part of parts) {
    current = resolve(current, part);
    try {
      if (lstatSync(current).isSymbolicLink()) {
        throw new McpToolError("path_not_allowed", "Symlinked paths are not readable through the MCP server.");
      }
    } catch (error) {
      if (error instanceof McpToolError) throw error;
      return; // Missing components are reported by the realpath below.
    }
  }
}

export async function withTimeout<T>(work: Promise<T>, ms: number, label: string): Promise<T> {
  const signal = AbortSignal.timeout(ms);
  let onAbort: (() => void) | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_resolve, reject) => {
        onAbort = () => reject(new McpToolError("timeout", `${label} timed out after ${ms} ms.`));
        signal.addEventListener("abort", onAbort, { once: true });
        if (signal.aborted) onAbort();
      }),
    ]);
  } finally {
    if (onAbort) signal.removeEventListener("abort", onAbort);
  }
}
