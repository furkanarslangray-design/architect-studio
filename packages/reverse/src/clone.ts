import { createHash } from "node:crypto";
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { validateState, type ArchState } from "@architect-studio/core";
import { buildPackage } from "@architect-studio/packager";

/**
 * Clone flow: adapt a generated architecture to an existing project.
 *
 * The packager turns an `ArchState` into a deterministic file set (docs, task
 * packets, contracts, ADRs). Cloning applies that file set onto a project that
 * already exists: existing files are never overwritten unless the caller passes
 * `force`, a file whose bytes already match is reported as unchanged instead of
 * rewritten, and every path is proven to stay inside the project root and to
 * avoid symlinks. The same project tree and the same `ArchState` therefore
 * produce the same plan and the same `sha256`.
 */

export const CLONE_PLAN_VERSION = 1;

export type CloneErrorCode =
  | "invalid_root"
  | "invalid_architecture"
  | "path_escape"
  | "symlink_rejected"
  | "too_many_files"
  | "write_failed";

export class CloneError extends Error {
  constructor(
    readonly code: CloneErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "CloneError";
  }
}

export interface CloneOptions {
  /** Existing project directory the generated package is adapted onto. */
  root: string;
  /** The architecture whose generated package is cloned into the project. */
  state: ArchState;
  /** Overwrite files that already exist with different content. */
  force?: boolean;
  /** Compute the plan and the digest without touching the project. */
  dryRun?: boolean;
  /** Bound on the entries walked in the existing tree (default 4000). */
  maxFiles?: number;
  /** Bound on the directory depth walked in the existing tree (default 16). */
  maxDepth?: number;
  /** Files larger than this are not read for comparison (default 2 MiB). */
  maxBytes?: number;
}

export interface CloneResult {
  /** Canonical project root the plan was computed against. */
  root: string;
  /** Digest of the plan; equal inputs and state give an equal digest. */
  sha256: string;
  /** Generated files written because nothing existed at that path. */
  created: string[];
  /** Generated files overwritten because `force` was set. */
  changed: string[];
  /** Generated files skipped because the existing content is identical. */
  unchanged: string[];
  /** Existing paths left untouched (conflicts without `force`, directories). */
  skipped: string[];
  /** Entries walked in the existing project tree. */
  scanned: number;
  warnings: string[];
}

/** Directories that never belong to the clone target. */
const IGNORED_DIRECTORIES = new Set([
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
]);

const DEFAULT_MAX_FILES = 4000;
const DEFAULT_MAX_DEPTH = 16;
const DEFAULT_MAX_BYTES = 2 * 1024 * 1024;

interface InventoryEntry {
  path: string;
  size: number;
}

interface Inventory {
  files: Map<string, InventoryEntry>;
  directories: Set<string>;
  symlinks: string[];
  scanned: number;
}

type Outcome = "created" | "changed" | "unchanged" | "skipped";

interface PlanEntry {
  path: string;
  content: string;
  outcome: Outcome;
  /** Digest of the bytes already at that path, when a regular file exists. */
  existingDigest?: string;
  newDigest: string;
}

/**
 * Normalises a generated file path and refuses anything that could leave the
 * project root: absolute paths, drive letters, `..` segments and NUL bytes.
 */
export function assertClonePath(input: string): string {
  if (typeof input !== "string" || input.trim().length === 0) {
    throw new CloneError("path_escape", "Generated file path is empty.");
  }
  if (input.includes("\u0000")) {
    throw new CloneError("path_escape", "Generated file path must not contain null bytes.");
  }
  if (isAbsolute(input) || /^[A-Za-z]:/.test(input) || input.startsWith("/") || input.startsWith("\\")) {
    throw new CloneError("path_escape", `Generated file path must be relative: ${input}`);
  }
  const segments = input.split(/[\\/]+/).filter((segment) => segment.length > 0 && segment !== ".");
  if (segments.some((segment) => segment === "..")) {
    throw new CloneError("path_escape", `Generated file path must not contain "..": ${input}`);
  }
  if (segments.length === 0) {
    throw new CloneError("path_escape", `Generated file path does not name a file: ${input}`);
  }
  return segments.join("/");
}

function within(root: string, target: string): boolean {
  return target === root || target.startsWith(root.endsWith(sep) ? root : `${root}${sep}`);
}

function digest(content: string | Buffer): string {
  return createHash("sha256").update(content).digest("hex");
}

function canonicalRoot(input: string): string {
  const trimmed = typeof input === "string" ? input.trim() : "";
  if (!trimmed) throw new CloneError("invalid_root", "Project root is empty.");
  if (trimmed.includes("\u0000")) throw new CloneError("invalid_root", "Project root must not contain null bytes.");
  const absolute = resolve(trimmed);
  let canonical: string;
  try {
    canonical = realpathSync(absolute);
  } catch {
    throw new CloneError("invalid_root", `Project path does not exist: ${input}`);
  }
  let isDirectory = false;
  try {
    isDirectory = statSync(canonical).isDirectory();
  } catch {
    isDirectory = false;
  }
  if (!isDirectory) throw new CloneError("invalid_root", `Project path is not a directory: ${input}`);
  return canonical;
}

/** Walks the existing tree once; symlinks are recorded, never followed. */
function scanTree(root: string, options: Required<Pick<CloneOptions, "maxFiles" | "maxDepth" | "maxBytes">>): Inventory {
  const files = new Map<string, InventoryEntry>();
  const directories = new Set<string>();
  const symlinks: string[] = [];
  const warnings: string[] = [];

  const walk = (directory: string, depth: number): void => {
    if (depth > options.maxDepth) return;
    let entries;
    try {
      entries = readdirSync(directory, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
      if (files.size >= options.maxFiles) {
        throw new CloneError("too_many_files", `Project tree exceeds ${options.maxFiles} files.`);
      }
      const fullPath = join(directory, entry.name);
      const relativePath = relative(root, fullPath).split(sep).join("/");
      if (entry.isSymbolicLink()) {
        symlinks.push(relativePath);
        continue;
      }
      if (entry.isDirectory()) {
        if (IGNORED_DIRECTORIES.has(entry.name)) continue;
        directories.add(relativePath);
        walk(fullPath, depth + 1);
        continue;
      }
      if (!entry.isFile()) continue;
      let size = 0;
      try {
        size = statSync(fullPath).size;
      } catch {
        warnings.push(`Could not stat ${relativePath}`);
        continue;
      }
      if (size > options.maxBytes) {
        warnings.push(`Skipped ${relativePath}: larger than ${options.maxBytes} bytes`);
        continue;
      }
      files.set(relativePath, { path: relativePath, size });
    }
  };

  walk(root, 0);
  return { files, directories, symlinks, scanned: files.size };
}

/**
 * A symlink is an indirection the caller did not name: refuse to write through
 * one, so a link inside the project cannot redirect the clone outside it.
 */
function assertNoSymlinkChain(root: string, target: string): void {
  const parts = relative(root, target).split(sep).filter(Boolean);
  let current = root;
  for (const part of parts) {
    current = join(current, part);
    let info;
    try {
      info = lstatSync(current);
    } catch {
      return; // The rest of the chain does not exist yet.
    }
    if (info.isSymbolicLink()) {
      throw new CloneError("symlink_rejected", `Refusing to write through the symlink ${relative(root, current)}`);
    }
  }
}

function planDigest(entries: PlanEntry[]): string {
  const hash = createHash("sha256");
  hash.update(`clone-plan-v${CLONE_PLAN_VERSION}\n`);
  for (const entry of [...entries].sort((left, right) => left.path.localeCompare(right.path))) {
    hash.update(`${entry.path}\u0000${entry.outcome}\u0000${entry.existingDigest ?? "-"}\u0000${entry.newDigest}\n`);
  }
  return hash.digest("hex");
}

function readExisting(root: string, relativePath: string): string | undefined {
  try {
    return readFileSync(join(root, relativePath), "utf8");
  } catch {
    return undefined;
  }
}

function writeAtomically(target: string, content: string): void {
  mkdirSync(dirname(target), { recursive: true });
  const temporary = `${target}.clone-${process.pid}.tmp`;
  writeFileSync(temporary, content, "utf8");
  try {
    renameSync(temporary, target);
  } catch (error) {
    try {
      rmSync(temporary, { force: true });
    } catch {
      // Cleanup failure must not mask the original error.
    }
    throw error;
  }
}

/**
 * Adapts the package generated from `state` to the existing project at
 * `options.root`. Existing files are preserved unless `force` is set.
 */
export async function cloneProject(options: CloneOptions): Promise<CloneResult> {
  const root = canonicalRoot(options.root);
  const errors = validateState(options.state);
  if (errors.length > 0) {
    throw new CloneError("invalid_architecture", `Invalid architecture state: ${errors.join("; ")}`);
  }

  const limits = {
    maxFiles: options.maxFiles ?? DEFAULT_MAX_FILES,
    maxDepth: options.maxDepth ?? DEFAULT_MAX_DEPTH,
    maxBytes: options.maxBytes ?? DEFAULT_MAX_BYTES,
  };
  const inventory = scanTree(root, limits);
  const warnings: string[] = [];
  if (inventory.symlinks.length > 0) {
    warnings.push(`Ignored ${inventory.symlinks.length} symbolic link(s): ${inventory.symlinks.slice(0, 5).join(", ")}`);
  }

  // `reproducible` zeroes the timing metric, so two runs of the same state hash
  // identically instead of differing by the build duration.
  const built = await buildPackage(options.state, { reproducible: true });
  const generated = new Map<string, string>();
  for (const [key, value] of Object.entries(built.files)) {
    const safe = assertClonePath(key);
    if (generated.has(safe)) {
      throw new CloneError("path_escape", `Two generated files normalise to the same path: ${safe}`);
    }
    generated.set(safe, value);
  }
  const generatedPaths = [...generated.keys()].sort((left, right) => left.localeCompare(right));
  if (inventory.scanned + generatedPaths.length > limits.maxFiles) {
    throw new CloneError("too_many_files", `Clone would touch more than ${limits.maxFiles} files.`);
  }

  const force = options.force === true;
  const entries: PlanEntry[] = [];
  for (const path of generatedPaths) {
    const content = generated.get(path) ?? "";
    const target = resolve(root, path);
    if (!within(root, target)) {
      throw new CloneError("path_escape", `Generated file path escapes the project root: ${path}`);
    }
    assertNoSymlinkChain(root, target);

    const existing = inventory.files.get(path);
    if (!existing) {
      if (inventory.directories.has(path)) {
        warnings.push(`Skipped ${path}: a directory occupies that path`);
        entries.push({ path, content, outcome: "skipped", newDigest: digest(content) });
        continue;
      }
      entries.push({ path, content, outcome: "created", newDigest: digest(content) });
      continue;
    }

    const current = readExisting(root, path);
    const currentDigest = current === undefined ? undefined : digest(current);
    if (current !== undefined && currentDigest === digest(content)) {
      entries.push({ path, content, outcome: "unchanged", existingDigest: currentDigest, newDigest: digest(content) });
      continue;
    }
    if (!force) {
      entries.push({ path, content, outcome: "skipped", existingDigest: currentDigest, newDigest: digest(content) });
      continue;
    }
    entries.push({ path, content, outcome: "changed", existingDigest: currentDigest, newDigest: digest(content) });
  }

  const sha256 = planDigest(entries);

  if (!options.dryRun) {
    const created: string[] = [];
    try {
      for (const entry of entries) {
        if (entry.outcome !== "created" && entry.outcome !== "changed") continue;
        const target = resolve(root, entry.path);
        if (!within(root, target)) {
          throw new CloneError("path_escape", `Generated file path escapes the project root: ${entry.path}`);
        }
        assertNoSymlinkChain(root, target);
        try {
          writeAtomically(target, entry.content);
        } catch (error) {
          throw new CloneError(
            "write_failed",
            `Could not write ${entry.path}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
        if (entry.outcome === "created") created.push(entry.path);
      }
    } catch (error) {
      // A half-applied clone is worse than none: remove only the files this run
      // created, leaving pre-existing files and forced overwrites untouched.
      for (const path of created) {
        try {
          rmSync(join(root, path), { force: true });
        } catch {
          // Best effort; the original error is what the caller needs.
        }
      }
      throw error;
    }
  }

  const collect = (outcome: Outcome): string[] =>
    entries
      .filter((entry) => entry.outcome === outcome)
      .map((entry) => entry.path)
      .sort((left, right) => left.localeCompare(right));

  return {
    root,
    sha256,
    created: collect("created"),
    changed: collect("changed"),
    unchanged: collect("unchanged"),
    skipped: collect("skipped"),
    scanned: inventory.scanned,
    warnings,
  };
}
