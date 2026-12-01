import type { AddressInfo } from "node:net";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createMemoryStore, type ObjectStore } from "@architect-studio/cloud";

import { createServer } from "../src/server";

/**
 * Task 4 through the real transport: with object storage configured,
 * `architect_generate` uploads the ZIP and answers with a presigned URL; with
 * no store it keeps writing the file exactly as before.
 */
const scratch = mkdtempSync(join(tmpdir(), "mcp-storage-"));

afterAll(() => rmSync(scratch, { recursive: true, force: true }));

async function startServer(objects?: ObjectStore) {
  const server = createServer({ rateLimitPerMinute: 0, ...(objects ? { objects } : {}) });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  return { server, baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}

async function stopServer(server: ReturnType<typeof createServer>): Promise<void> {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
}

/** `outputPath` is optional: with a store the upload is the only destination. */
async function generate(baseUrl: string, outputPath?: string) {
  const client = new Client({ name: "storage-test", version: "1.0.0" });
  const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`));
  await client.connect(transport);
  try {
    const result = await client.callTool({
      name: "architect_generate",
      arguments: {
        idea: "postgres orders api with redis events",
        demo: true,
        ...(outputPath ? { outputPath } : {}),
      },
    });
    expect(result.isError).toBeFalsy();
    return JSON.parse((result.content as { text: string }[])[0].text) as {
      outputPath?: string;
      sizeBytes: number;
      package?: { sha256: string; bytes: number; downloadUrl: string; expiresAt: string; deduped: boolean };
    };
  } finally {
    await client.close();
  }
}

describe("architect_generate with object storage", () => {
  it("uploads the package once and returns a presigned download", async () => {
    const objects = createMemoryStore();
    const { server, baseUrl } = await startServer(objects);
    const outputPath = join(scratch, "hosted.zip");
    try {
      const first = await generate(baseUrl, outputPath);
      expect(first.package).toBeDefined();
      expect(first.package?.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(first.package?.deduped).toBe(false);
      expect(first.package?.bytes).toBe(first.sizeBytes);
      expect(first.package?.downloadUrl).toContain(`/packages/local-user/${first.package?.sha256}.zip`);
      expect(Date.parse(first.package?.expiresAt ?? "")).toBeGreaterThan(Date.now());
      // Nothing was written to the host filesystem in remote mode.
      expect(first.outputPath).toBeUndefined();
      expect(existsSync(outputPath)).toBe(false);
      expect(await objects.head(`packages/local-user/${first.package?.sha256}.zip`)).toEqual({
        size: first.sizeBytes,
      });

      const second = await generate(baseUrl, outputPath);
      // The key is content-addressed, so the second archive lives under its own
      // sha; an identical one would have hit `head` and skipped the upload
      // (covered with a fixed sha in the cloud package tests).
      expect(second.package?.downloadUrl).toContain(`/packages/local-user/${second.package?.sha256}.zip`);
      expect(await objects.head(`packages/local-user/${second.package?.sha256}.zip`)).toBeDefined();
    } finally {
      await stopServer(server);
    }
  }, 60_000);

  it("does not require an outputPath when a store is configured", async () => {
    const objects = createMemoryStore();
    const { server, baseUrl } = await startServer(objects);
    try {
      const payload = await generate(baseUrl);
      expect(payload.outputPath).toBeUndefined();
      expect(payload.package?.downloadUrl).toContain(`/packages/local-user/${payload.package?.sha256}.zip`);
      expect(await objects.head(`packages/local-user/${payload.package?.sha256}.zip`)).toEqual({
        size: payload.sizeBytes,
      });
    } finally {
      await stopServer(server);
    }
  }, 60_000);

  it("writes the ZIP to disk when no object store is configured", async () => {
    const { server, baseUrl } = await startServer();
    const outputPath = join(scratch, "local.zip");
    try {
      const payload = await generate(baseUrl, outputPath);
      expect(payload.package).toBeUndefined();
      expect(payload.outputPath).toBe(outputPath);
      expect(existsSync(outputPath)).toBe(true);
    } finally {
      await stopServer(server);
    }
  }, 60_000);
});
