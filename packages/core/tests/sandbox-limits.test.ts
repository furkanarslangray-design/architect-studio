import { describe, expect, it } from "vitest";
import {
  CONTAINER_SANDBOX_FLAGS,
  SANDBOX_TIMEOUT_MS,
  SandboxResourceError,
  SandboxTimeoutError,
  classifySandboxFailure,
  containerSandboxArgs,
} from "../src/sandbox";

describe("sandbox limits", () => {
  it("uses fixed container flags with a 64 MB writable tmpfs", () => {
    expect(SANDBOX_TIMEOUT_MS).toBe(30_000);
    expect(CONTAINER_SANDBOX_FLAGS).toEqual([
      "--memory=512m",
      "--cpus=0.5",
      "--pids-limit=64",
      "--network=none",
      "--read-only",
      "--tmpfs",
      "/tmp:rw,noexec,nosuid,size=64m",
    ]);
    const args = containerSandboxArgs({
      name: "job",
      workspace: "/tmp/ws",
      image: "node:22-alpine",
      command: "node",
      args: ["-e", "1"],
      env: { CI: "1" },
    });
    for (const flag of CONTAINER_SANDBOX_FLAGS) expect(args).toContain(flag);
    expect(args).toContain("/tmp:rw,noexec,nosuid,size=64m");
  });

  it("names the limit when memory, pids, disk or time runs out", () => {
    const memory = classifySandboxFailure({ exitCode: 137, stderr: "Killed", driver: "docker" });
    expect(memory).toBeInstanceOf(SandboxResourceError);
    expect(memory?.message).toMatch(/memory limit 512m/);

    const oom = classifySandboxFailure({ exitCode: 1, stderr: "Out of memory: Killed process", driver: "temp-dir" });
    expect(oom?.message).toMatch(/memory limit 512m/);

    const pids = classifySandboxFailure({ exitCode: 1, stderr: "pids limit reached", driver: "docker" });
    expect(pids?.message).toMatch(/pids limit 64/);

    const disk = classifySandboxFailure({ exitCode: 1, stderr: "No space left on device", driver: "docker" });
    expect(disk?.message).toMatch(/tmpfs limit of 64 MB/);

    const timeout = classifySandboxFailure({ exitCode: null, stderr: "", timedOut: true, driver: "temp-dir" }, 30_000);
    expect(timeout).toBeInstanceOf(SandboxTimeoutError);
    expect(timeout?.message).toMatch(/timed out after 30000ms/);
  });
});
