import { closeSync, constants, ftruncateSync, openSync, readFileSync, writeSync } from "node:fs";

/**
 * TOCTOU-free text writes.
 *
 * The usual `existsSync` + `readFileSync` + `writeFileSync` sequence checks one
 * path and then acts on another: between the two calls the entry can be
 * replaced (with a symlink, a directory or another file), so the decision and
 * the write may not refer to the same object. These helpers open the file once
 * and decide from that descriptor:
 *
 * - a new file is created with `O_CREAT | O_EXCL`, so an existing entry can
 *   never be truncated by the create path (`EEXIST` is the expected answer);
 * - an existing file is opened with `O_NOFOLLOW`, so a symlink is refused
 *   instead of followed;
 * - the read that decides "unchanged vs. overwrite" happens through the same
 *   descriptor that performs the write.
 */

export type TextWriteOutcome = "created" | "updated" | "unchanged" | "exists";

/** Raised when a write would have to follow a symlink to reach its target. */
export class SymlinkWriteError extends Error {
  constructor(readonly path: string) {
    super(`Refusing to write through a symlink: ${path}`);
    this.name = "SymlinkWriteError";
  }
}

const NO_FOLLOW = typeof constants.O_NOFOLLOW === "number" ? constants.O_NOFOLLOW : 0;

function codeOf(error: unknown): string | undefined {
  return (error as NodeJS.ErrnoException | undefined)?.code;
}

function openExisting(path: string, flags: number): number {
  try {
    return openSync(path, flags | NO_FOLLOW);
  } catch (error) {
    if (codeOf(error) === "ELOOP" || codeOf(error) === "EMLINK") throw new SymlinkWriteError(path);
    throw error;
  }
}

/**
 * Writes `content` to `path` and reports what happened without a separate
 * existence check. With `overwrite: false` an existing file with different
 * content is left untouched and reported as `exists`.
 */
export function writeTextOutcome(path: string, content: string, options: { overwrite?: boolean } = {}): TextWriteOutcome {
  let created: number | undefined;
  try {
    created = openSync(path, constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY);
  } catch (error) {
    if (codeOf(error) !== "EEXIST") throw error;
  }
  if (created !== undefined) {
    try {
      writeSync(created, content);
    } finally {
      closeSync(created);
    }
    return "created";
  }

  const fd = openExisting(path, options.overwrite === true ? constants.O_RDWR : constants.O_RDONLY);
  try {
    const current = readFileSync(fd, "utf8");
    if (current === content) return "unchanged";
    if (options.overwrite !== true) return "exists";
    ftruncateSync(fd, 0);
    writeSync(fd, content, 0, "utf8");
    return "updated";
  } finally {
    closeSync(fd);
  }
}

/**
 * Reads, transforms and rewrites an existing file through one descriptor, so a
 * concurrent rename cannot make the transform and the write disagree.
 */
export function updateTextFile(path: string, transform: (current: string) => string): "updated" | "unchanged" {
  const fd = openExisting(path, constants.O_RDWR);
  try {
    const current = readFileSync(fd, "utf8");
    const next = transform(current);
    if (next === current) return "unchanged";
    ftruncateSync(fd, 0);
    writeSync(fd, next, 0, "utf8");
    return "updated";
  } finally {
    closeSync(fd);
  }
}
