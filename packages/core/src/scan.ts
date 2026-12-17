import { closeSync, openSync, readSync, readdirSync, realpathSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

/**
 * Repository scanner with hard resource limits.
 *
 * The defaults are the security budget: at most 5,000 files, 1 MiB per file,
 * depth 12, symlinks are not followed (a loop is refused immediately), and
 * `node_modules`, `.git` and binary files are skipped. Every scan also carries
 * an AbortSignal timeout of 30 seconds.
 */

export const SCAN_TIMEOUT_MS = 30_000;

export const SCAN_LIMITS = {
  maxFiles: 5_000,
  maxFileBytes: 1024 * 1024,
  maxDepth: 12,
  followSymbolicLinks: false,
  timeoutMs: SCAN_TIMEOUT_MS,
} as const;

export const SCAN_IGNORED_DIRECTORIES = [
  "node_modules",
  ".git",
  ".hg",
  ".svn",
  "dist",
  "build",
  "out",
  "coverage",
  ".next",
  ".nuxt",
  ".turbo",
  ".cache",
  ".venv",
  "venv",
  "__pycache__",
  "vendor",
  "target",
  ".idea",
  ".vscode",
] as const;

export class ScanLimitError extends Error {
  readonly code = "scan_limit";
  readonly limit: string;

  constructor(limit: string, message: string) {
    super(message);
    this.name = "ScanLimitError";
    this.limit = limit;
  }
}

export class ScanTimeoutError extends Error {
  readonly code = "scan_timeout";
  readonly timeoutMs: number;

  constructor(timeoutMs: number = SCAN_TIMEOUT_MS) {
    super(`Repository scan timed out after ${timeoutMs}ms and was aborted.`);
    this.name = "ScanTimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

export interface ScanOptions {
  maxFiles?: number;
  maxFileBytes?: number;
  maxDepth?: number;
  ignore?: string[];
  followSymbolicLinks?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
  /** stop silently at maxFiles instead of throwing (used by legacy callers). */
  truncateAtFileLimit?: boolean;
}

export interface ScannedRepositoryFile {
  path: string;
  relativePath: string;
  size: number;
  mtimeMs: number;
}

export interface ScanResult {
  files: ScannedRepositoryFile[];
  skipped: string[];
  symlinks: string[];
}

const MAX_SKIPPED_ENTRIES = 200;
const BINARY_PROBE_BYTES = 8192;

function isBinary(path: string): boolean {
  let fd: number | undefined;
  try {
    fd = openSync(path, "r");
    const buffer = Buffer.alloc(BINARY_PROBE_BYTES);
    const read = readSync(fd, buffer, 0, BINARY_PROBE_BYTES, 0);
    return buffer.subarray(0, read).includes(0);
  } catch {
    return false;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

export function scanRepository(root: string, options: ScanOptions = {}): ScanResult {
  const resolvedRoot = resolve(root);
  const maxFiles = options.maxFiles ?? SCAN_LIMITS.maxFiles;
  const maxFileBytes = options.maxFileBytes ?? SCAN_LIMITS.maxFileBytes;
  const maxDepth = options.maxDepth ?? SCAN_LIMITS.maxDepth;
  const followSymbolicLinks = options.followSymbolicLinks ?? SCAN_LIMITS.followSymbolicLinks;
  const timeoutMs = options.timeoutMs ?? SCAN_LIMITS.timeoutMs;
  const signal = options.signal
    ? AbortSignal.any([options.signal, AbortSignal.timeout(30_000)])
    : options.timeoutMs === undefined
      ? AbortSignal.timeout(30_000)
      : AbortSignal.timeout(options.timeoutMs);
  const ignored = new Set<string>([...SCAN_IGNORED_DIRECTORIES, ...(options.ignore ?? [])]);
  const truncateAtFileLimit = options.truncateAtFileLimit === true;
  let truncated = false;
  const files: ScannedRepositoryFile[] = [];
  const skipped: string[] = [];
  const symlinks: string[] = [];
  const ancestors = new Set<string>();

  const checkAborted = () => {
    if (signal.aborted) throw new ScanTimeoutError(timeoutMs);
  };
  const noteSkip = (value: string) => {
    if (skipped.length < MAX_SKIPPED_ENTRIES) skipped.push(value);
    else if (skipped.length === MAX_SKIPPED_ENTRIES) skipped.push("…more entries omitted");
  };

  const walk = (directory: string, depth: number) => {
    checkAborted();
    if (truncated || depth > maxDepth) return;
    let entries;
    try {
      entries = readdirSync(directory, { withFileTypes: true });
    } catch {
      noteSkip(relative(resolvedRoot, directory) || ".");
      return;
    }
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      checkAborted();
      if (truncated) return;
      if (entry.name.startsWith(".") && !["github", "env.example"].includes(entry.name.replace(/^\./, ""))) {
        if (entry.isDirectory()) {
          noteSkip(relative(resolvedRoot, entry.isDirectory() ? join(directory, entry.name) : directory) || ".");
          continue;
        }
      }
      const fullPath = join(directory, entry.name);
      const relativePath = relative(resolvedRoot, fullPath).split(sep).join("/");

      if (entry.isSymbolicLink()) {
        symlinks.push(relativePath);
        if (!followSymbolicLinks) {
          let target: string | undefined;
          try {
            target = realpathSync(fullPath);
          } catch {
            target = undefined;
          }
          if (target && ancestors.has(target)) {
            throw new ScanLimitError(
              "file_limit",
              `Repository scan stopped by the file limit policy: symbolic link loop at ${relativePath}.`,
            );
          }
          noteSkip(relativePath);
          continue;
        }
        let target: string;
        try {
          target = realpathSync(fullPath);
        } catch {
          noteSkip(relativePath);
          continue;
        }
        if (ancestors.has(target)) {
          throw new ScanLimitError(
            "file_limit",
            `Repository scan stopped by the file limit policy: symbolic link loop at ${relativePath}.`,
          );
        }
        let targetStats;
        try {
          targetStats = statSync(target);
        } catch {
          noteSkip(relativePath);
          continue;
        }
        if (targetStats.isDirectory()) {
          if (ignored.has(entry.name)) {
            noteSkip(relativePath);
            continue;
          }
          ancestors.add(target);
          walk(fullPath, depth + 1);
          ancestors.delete(target);
        } else if (targetStats.isFile()) {
          if (targetStats.size > maxFileBytes) {
            noteSkip(relativePath);
            continue;
          }
          if (files.length >= maxFiles) {
            if (truncateAtFileLimit) {
              truncated = true;
              return;
            }
            throw new ScanLimitError(
              "file_limit",
              `Repository scan stopped at the file limit: more than ${maxFiles} files.`,
            );
          }
          files.push({ path: fullPath, relativePath, size: targetStats.size, mtimeMs: targetStats.mtimeMs });
        }
        continue;
      }

      if (entry.isDirectory()) {
        if (ignored.has(entry.name)) {
          noteSkip(relativePath);
          continue;
        }
        let realDirectory: string;
        try {
          realDirectory = realpathSync(fullPath);
        } catch {
          realDirectory = fullPath;
        }
        ancestors.add(realDirectory);
        walk(fullPath, depth + 1);
        ancestors.delete(realDirectory);
        continue;
      }
      if (!entry.isFile()) continue;

      let stats;
      try {
        stats = statSync(fullPath);
      } catch {
        noteSkip(relativePath);
        continue;
      }
      if (stats.size > maxFileBytes) {
        noteSkip(relativePath);
        continue;
      }
      if (isBinary(fullPath)) {
        noteSkip(relativePath);
        continue;
      }
      if (files.length >= maxFiles) {
        if (truncateAtFileLimit) {
          truncated = true;
          return;
        }
        throw new ScanLimitError(
          "file_limit",
          `Repository scan stopped at the file limit: more than ${maxFiles} files.`,
        );
      }
      files.push({ path: fullPath, relativePath, size: stats.size, mtimeMs: stats.mtimeMs });
    }
  };

  let rootReal: string;
  try {
    rootReal = realpathSync(resolvedRoot);
  } catch {
    rootReal = resolvedRoot;
  }
  ancestors.add(rootReal);
  walk(resolvedRoot, 0);
  ancestors.delete(rootReal);
  return { files, skipped, symlinks };
}
