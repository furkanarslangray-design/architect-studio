import type { ArchState } from "@architect-studio/core";

import { HttpError } from "./http";

/**
 * Upload limits, in the same language as the sandbox (S4): 5 000 files, 1 MiB
 * per file, 512 MiB of memory and 30 seconds.
 *
 * The service accepts no archive: a canvas save is JSON, and the only path a
 * caller can name is the reverse allowlist (`reverse-guard.ts`). So the file
 * count becomes the entry budget of one save, the per-file size becomes the
 * budget of one entry, and the memory and time limits stay the sandbox's.
 */
export const UPLOAD_LIMITS = {
  maxFiles: 5_000,
  maxFileBytes: 1024 * 1024,
  memoryBytes: 512 * 1024 * 1024,
  timeoutMs: 30_000,
} as const;

/** `../x`, `/etc/passwd`, `C:\\x`: a name that could leave its directory. */
const PATH_ESCAPE = /(^\/|^[a-zA-Z]:[\\/]|(^|[\\/])\.\.([\\/]|$))/;

const MAX_NAME_LENGTH = 200;

function payloadTooLarge(code = "payload_too_large"): HttpError {
  return new HttpError(413, { key: "error.payloadTooLarge", code });
}

function assertSafeName(value: string, field: string): void {
  if (PATH_ESCAPE.test(value) || value.length > MAX_NAME_LENGTH) {
    throw new HttpError(400, {
      key: "error.invalidState",
      vars: { detail: `${field} must be a plain name` },
      code: "invalid_name",
    });
  }
}

/**
 * Rejects a save that is too large to be a canvas. Node, edge and entity ids
 * become file and symbol names in the generated package, so they are also
 * checked for path escapes and absolute paths.
 */
export function assertCanvasLimits(state: ArchState): void {
  const entries =
    state.nodes.length + state.edges.length + state.decisions.length + state.entities.length;
  if (entries > UPLOAD_LIMITS.maxFiles) throw payloadTooLarge("too_many_files");

  const serialized = JSON.stringify(state);
  if (Buffer.byteLength(serialized) > UPLOAD_LIMITS.maxFileBytes * 4) throw payloadTooLarge();

  for (const node of state.nodes) {
    assertSafeName(node.id, "id");
    assertSafeName(node.name, "name");
    if (node.name.length > MAX_NAME_LENGTH) throw payloadTooLarge();
  }
  for (const edge of state.edges) {
    assertSafeName(edge.id, "edge id");
  }
  for (const entity of state.entities) {
    assertSafeName(entity.name, "entity name");
  }
}
