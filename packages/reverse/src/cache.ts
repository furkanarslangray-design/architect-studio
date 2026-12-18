import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * Content-hash cache for reverse engineering.
 *
 * A cache key is the SHA-256 of the file inventory (relative path, size,
 * mtime) plus the content of every file small enough to influence the result,
 * plus the options that change the output. A run that does not change any input
 * therefore reuses the previous `ReverseResult` without re-parsing manifests,
 * re-running validators or spawning `rea`.
 *
 * Entries are stored one JSON file per key, written atomically (tmp + rename)
 * so an interrupted run cannot leave a half-written entry behind.
 */

export const REVERSE_CACHE_VERSION = 1;
/** Files larger than this contribute metadata only (they are usually binaries). */
export const CACHE_CONTENT_FILE_LIMIT = 64 * 1024;
/** Upper bound on bytes hashed per run; beyond it the inventory is metadata only. */
export const CACHE_CONTENT_BUDGET_BYTES = 8 * 1024 * 1024;
export const DEFAULT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export interface FingerprintEntry {
  relativePath: string;
  size: number;
  mtimeMs: number;
  /** Present when the file content was hashed. */
  digest?: string;
}

export interface CacheKeyOptions {
  /** Resolved repository root: two checkouts with identical content must not share an entry. */
  root?: string;
  useRea?: boolean;
  /** Model id when an optional model pass shapes the result. */
  model?: string;
  maxFiles?: number;
  maxDepth?: number;
  ignore?: string[];
  /** Identifies the analysis implementation; bump on output-shape changes. */
  version?: number;
}

export interface CacheEntry<T> {
  version: number;
  key: string;
  createdAt: string;
  result: T;
}

export function reverseCacheDir(env: NodeJS.ProcessEnv = process.env): string {
  const base = env.ARCHITECT_CACHE_DIR?.trim();
  return base && base.length > 0
    ? join(resolve(base), "reverse")
    : join(process.cwd(), ".architect", "cache", "reverse");
}

export function isReverseCacheEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const value = env.REVERSE_CACHE?.trim().toLowerCase();
  return !(value === "0" || value === "false" || value === "off");
}

/** Hash of the inventory, the relevant contents and the options that shape the result. */
export function fingerprintKey(entries: FingerprintEntry[], options: CacheKeyOptions = {}): string {
  const hash = createHash("sha256");
  hash.update(`v${options.version ?? REVERSE_CACHE_VERSION}\n`);
  hash.update(`root=${resolve(options.root ?? ".")}\n`);
  hash.update(
    `useRea=${options.useRea === true};model=${options.model ?? ""};maxFiles=${
      options.maxFiles ?? ""
    };maxDepth=${options.maxDepth ?? ""};ignore=${[...(options.ignore ?? [])].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).join(",")}\n`,
  );
  const sorted = [...entries].sort((left, right) => left.relativePath.localeCompare(right.relativePath));
  for (const entry of sorted) {
    hash.update(`${entry.relativePath}\u0000${entry.size}\u0000${entry.mtimeMs}\u0000${entry.digest ?? "-"}\n`);
  }
  return hash.digest("hex");
}

/**
 * Only inputs the analyzer actually reads need their content hashed; for
 * everything else the inventory metadata (path, size, mtime) is enough, which
 * keeps a warm run to a single stat walk.
 */
export function isContentRelevant(relativePath: string): boolean {
  // Segments instead of anchored regexes: a path with thousands of `/adr/`
  // pieces cannot backtrack, and the rule stays readable.
  const segments = relativePath.split(/[\\/]+/).filter(Boolean);
  const name = (segments[segments.length - 1] ?? "").toLowerCase();
  const parent = (segments[segments.length - 2] ?? "").toLowerCase();
  if (!name) return false;
  if (name === "package.json") return true;
  if (name.endsWith(".prisma")) return true;
  if (name === "dockerfile") return true;
  if (relativePath.endsWith("/.env.example") || name === ".env.example") return true;
  if (name.startsWith("compose") || name.startsWith("docker-compose")) {
    if (name.endsWith(".yml") || name.endsWith(".yaml")) return true;
  }
  return (parent === "adr" || parent === "decisions") && name.endsWith(".md");
}

/** Reads and hashes up to `CACHE_CONTENT_BUDGET_BYTES` of relevant file content. */
/**
 * Remembers content digests by (path, size, mtime) so repeated runs in the same
 * process do not re-read unchanged files. Bounded to keep memory flat.
 */
const DIGEST_MEMO_LIMIT = 4096;
const digestMemo = new Map<string, string>();

function memoizedDigest(path: string, size: number, mtimeMs: number): string | undefined {
  return digestMemo.get(`${path}\u0000${size}\u0000${mtimeMs}`);
}

function rememberDigest(path: string, size: number, mtimeMs: number, digest: string): void {
  if (digestMemo.size >= DIGEST_MEMO_LIMIT) digestMemo.clear();
  digestMemo.set(`${path}\u0000${size}\u0000${mtimeMs}`, digest);
}

export function digestContents(
  root: string,
  files: Array<{ relativePath: string; path: string; size: number; mtimeMs?: number }>,
): FingerprintEntry[] {
  let budget = CACHE_CONTENT_BUDGET_BYTES;
  return files.map((file) => {
    let mtimeMs = file.mtimeMs ?? 0;
    if (file.mtimeMs === undefined) {
      try {
        mtimeMs = statSync(file.path).mtimeMs;
      } catch {
        mtimeMs = 0;
      }
    }
    const base: FingerprintEntry = { relativePath: file.relativePath, size: file.size, mtimeMs };
    if (!isContentRelevant(file.relativePath)) return base;
    const cached = memoizedDigest(file.path, file.size, mtimeMs);
    if (cached) return { ...base, digest: cached };
    if (file.size > CACHE_CONTENT_FILE_LIMIT || file.size > budget) return base;
    try {
      const content = readFileSync(file.path);
      budget -= content.length;
      const digest = createHash("sha256").update(content).digest("hex");
      rememberDigest(file.path, file.size, mtimeMs, digest);
      return { ...base, digest };
    } catch {
      return base;
    }
  });
}

export function cachePath(dir: string, key: string): string {
  return join(dir, `${key}.json`);
}

export function readCache<T>(
  dir: string,
  key: string,
  options: { ttlMs?: number; now?: number } = {},
): T | undefined {
  const file = cachePath(dir, key);
  if (!existsSync(file)) return undefined;
  try {
    const entry = JSON.parse(readFileSync(file, "utf8")) as CacheEntry<T>;
    if (!entry || entry.version !== REVERSE_CACHE_VERSION || entry.key !== key) return undefined;
    const createdAt = Date.parse(entry.createdAt);
    const ttlMs = options.ttlMs ?? DEFAULT_CACHE_TTL_MS;
    const now = options.now ?? Date.now();
    if (!Number.isFinite(createdAt) || ttlMs > 0 && now - createdAt > ttlMs) return undefined;
    return entry.result;
  } catch {
    // A corrupt entry is ignored (and overwritten by the next write).
    return undefined;
  }
}

export function writeCache<T>(dir: string, key: string, result: T, now = Date.now()): string {
  mkdirSync(dir, { recursive: true });
  const file = cachePath(dir, key);
  const entry: CacheEntry<T> = {
    version: REVERSE_CACHE_VERSION,
    key,
    createdAt: new Date(now).toISOString(),
    result,
  };
  const temporary = `${file}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(entry)}\n`);
  try {
    renameSync(temporary, file);
  } catch (error) {
    try {
      unlinkSync(temporary);
    } catch {
      // ignore cleanup failure
    }
    throw error;
  }
  return file;
}
