import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  CONTAINER_SANDBOX_FLAGS,
  SandboxResourceError,
  SandboxTimeoutError,
  runInSandbox,
} from "../src";

const scratch = mkdtempSync(join(tmpdir(), "sandbox-limits-"));

afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
  } catch {
    return false;
  }
  // A killed grandchild can stay as a zombie when PID 1 does not reap it
  // (containers and CI sandboxes). A zombie runs nothing, so it is not alive.
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    const state = stat.slice(stat.lastIndexOf(")") + 2).trim().charAt(0);
    return state !== "Z" && state !== "X";
  } catch {
    return true;
  }
}

describe("sandbox resource limits", () => {
  it("passes fixed container flags and names the memory limit when the job is killed", async () => {
    const bin = join(scratch, "bin");
    const argsFile = join(scratch, "docker-args.txt");
    const script = join(bin, "docker");
    const previousPath = process.env.PATH;
    writeFileSync(join(scratch, "placeholder"), "");
    // Create the bin directory through a file path next to the script.
    const { mkdirSync } = await import("node:fs");
    mkdirSync(bin, { recursive: true });
    writeFileSync(
      script,
      `#!/bin/sh\nif [ "$1" = "--version" ]; then echo "Docker version 99.0"; exit 0; fi\n` +
        `if [ "$1" = "run" ]; then printf '%s\\n' "$@" > '${argsFile}'; echo Killed >&2; exit 137; fi\nexit 0\n`,
    );
    chmodSync(script, 0o755);
    process.env.PATH = `${bin}:${previousPath ?? ""}`;
    try {
      await expect(
        runInSandbox({
          sandbox: "docker",
          files: { "a.txt": "x" },
          command: "node",
          args: ["-e", "1"],
          network: true,
        }),
      ).rejects.toThrow(SandboxResourceError);
      await expect(
        runInSandbox({ sandbox: "docker", files: { "a.txt": "x" }, command: "node", args: ["-e", "1"], network: true }),
      ).rejects.toThrow(/memory limit 512m/);

      const recorded = readFileSync(argsFile, "utf8").split("\n");
      for (const flag of CONTAINER_SANDBOX_FLAGS) expect(recorded).toContain(flag);
      expect(recorded).not.toContain("--network");
      expect(recorded).toContain("--network=none");
      expect(recorded).toContain("/tmp:rw,noexec,nosuid,size=64m");
    } finally {
      process.env.PATH = previousPath;
    }
  });

  it("kills a sleeping job after the timeout and leaves no process behind", async () => {
    const pidFile = join(scratch, "sleeping.pid");
    const started = Date.now();
    await expect(
      runInSandbox({
        sandbox: "temp-dir",
        command: process.execPath,
        args: [
          "-e",
          "const fs=require('fs');const {spawn}=require('child_process');const child=spawn(process.execPath,['-e','setTimeout(()=>{},60000)']);fs.writeFileSync(process.argv[1],JSON.stringify({parent:process.pid,child:child.pid}));setTimeout(()=>{},60000);",
          pidFile,
        ],
        timeoutMs: 600,
      }),
    ).rejects.toThrow(SandboxTimeoutError);
    await expect(
      runInSandbox({
        sandbox: "temp-dir",
        command: process.execPath,
        args: ["-e", "setTimeout(()=>{},60000)"],
        timeoutMs: 200,
      }),
    ).rejects.toThrow(/timed out after 200ms/);
    expect(Date.now() - started).toBeLessThan(5_000);

    const pids = JSON.parse(readFileSync(pidFile, "utf8")) as { parent: number; child: number };
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(processAlive(pids.parent)).toBe(false);
    expect(processAlive(pids.child)).toBe(false);
  });
});
