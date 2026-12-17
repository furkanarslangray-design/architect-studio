/**
 * Fixed sandbox resource limits.
 *
 * Container drivers use one constant argv fragment; callers cannot widen the
 * memory, CPU, pid, network or filesystem budget. The architecture host has
 * 512 MiB RAM, half a CPU, 64 pids, no network, a read-only root filesystem and
 * a 64 MiB writable tmpfs at /tmp.
 */

export const SANDBOX_TIMEOUT_MS = 30_000;

export const CONTAINER_LIMITS = {
  memory: "512m",
  cpus: "0.5",
  pidsLimit: 64,
  tmpfsBytes: 64 * 1024 * 1024,
  tmpfs: "/tmp:rw,noexec,nosuid,size=64m",
} as const;

export const CONTAINER_SANDBOX_FLAGS = [
  `--memory=${CONTAINER_LIMITS.memory}`,
  `--cpus=${CONTAINER_LIMITS.cpus}`,
  `--pids-limit=${CONTAINER_LIMITS.pidsLimit}`,
  "--network=none",
  "--read-only",
  "--tmpfs",
  CONTAINER_LIMITS.tmpfs,
] as const;

export type SandboxLimitName = "memory" | "pids" | "disk" | "timeout";

export class SandboxTimeoutError extends Error {
  readonly code = "sandbox_timeout";
  readonly limitMs: number;

  constructor(timeoutMs: number = SANDBOX_TIMEOUT_MS) {
    super(`Sandbox job timed out after ${timeoutMs}ms and its process tree was killed.`);
    this.name = "SandboxTimeoutError";
    this.limitMs = timeoutMs;
  }
}

export class SandboxResourceError extends Error {
  readonly code = "sandbox_resource_limit";
  readonly limit: SandboxLimitName;

  constructor(limit: SandboxLimitName, message: string) {
    super(message);
    this.name = "SandboxResourceError";
    this.limit = limit;
  }
}

/** Fresh copy so callers cannot mutate the shared fragment. */
export function containerSandboxFlags(): string[] {
  return [...CONTAINER_SANDBOX_FLAGS];
}

export interface ContainerRunOptions {
  name: string;
  workspace: string;
  image: string;
  command: string;
  args?: string[];
  env?: Record<string, string>;
}

/** Builds the fixed `docker`/`podman` run argv for a sandbox job. */
export function containerSandboxArgs(options: ContainerRunOptions): string[] {
  const args = ["run", "--rm", "--name", options.name, ...CONTAINER_SANDBOX_FLAGS];
  args.push("--workdir", "/workspace", "--volume", `${options.workspace}:/workspace:rw`);
  for (const [key, value] of Object.entries(options.env ?? {})) {
    args.push("--env", `${key}=${value}`);
  }
  args.push(options.image, options.command, ...(options.args ?? []));
  return args;
}

/**
 * Turns a killed or failed sandbox result into a clear resource error that
 * names the limit. Returns undefined for an ordinary non-zero exit.
 */
export function classifySandboxFailure(result: {
  exitCode: number | null;
  stderr: string;
  timedOut?: boolean;
  driver?: string;
}, timeoutMs: number = SANDBOX_TIMEOUT_MS): SandboxTimeoutError | SandboxResourceError | undefined {
  if (result.timedOut) return new SandboxTimeoutError(timeoutMs);
  const output = result.stderr.toLowerCase();
  if (/out of memory|oom|memory limit|cannot allocate memory|allocation failed/.test(output)) {
    return new SandboxResourceError(
      "memory",
      `Sandbox job exceeded the memory limit ${CONTAINER_LIMITS.memory} and was killed.`,
    );
  }
  if (
    (result.driver === "docker" || result.driver === "podman") &&
    result.exitCode === 137
  ) {
    return new SandboxResourceError(
      "memory",
      `Sandbox job exceeded the memory limit ${CONTAINER_LIMITS.memory} and was killed.`,
    );
  }
  if (/pids limit|fork: retry|resource temporarily unavailable/.test(output)) {
    return new SandboxResourceError(
      "pids",
      `Sandbox job exceeded the pids limit ${CONTAINER_LIMITS.pidsLimit} and was killed.`,
    );
  }
  if (/no space left on device|disk quota/.test(output)) {
    return new SandboxResourceError(
      "disk",
      `Sandbox job exceeded the writable tmpfs limit of 64 MB and was killed.`,
    );
  }
  return undefined;
}
