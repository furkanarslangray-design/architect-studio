/**
 * Sandbox identifiers and guards.
 *
 * Kept separate from `index.ts` so the CLI and the HTTP server can validate a
 * sandbox name at startup without loading the child-process drivers.
 */

export const SANDBOX_TYPES = [
  "auto",
  "temp-dir",
  "bwrap",
  "podman",
  "docker",
  "firejail",
  "systemd-run",
] as const;

export type SandboxType = (typeof SANDBOX_TYPES)[number];
export type SandboxId = Exclude<SandboxType, "auto">;
export type IsolationLevel = "directory" | "process" | "namespace" | "container";

export function isSandboxType(value: unknown): value is SandboxType {
  return typeof value === "string" && (SANDBOX_TYPES as readonly string[]).includes(value);
}
