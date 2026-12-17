import type { AddressInfo } from "node:net";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createMemoryBillingStore } from "@architect-studio/billing";
import { LOCAL_USER_ID } from "../src/auth";
import { createBillingFromEnv } from "../src/billing";
import { createServer } from "../src/server";

const scratch = mkdtempSync(join(tmpdir(), "scan-quota-"));
afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

describe("killed reverse scans count against quota", () => {
  it("records a usage row when a hostile repository hits the file limit", async () => {
    const root = join(scratch, "hostile");
    mkdirSync(root, { recursive: true });
    for (let index = 0; index < 5_001; index += 1) {
      writeFileSync(join(root, `f-${index}.txt`), "x");
    }
    const store = createMemoryBillingStore();
    store.seedUser(LOCAL_USER_ID, "pro");
    const billing = createBillingFromEnv({}, { store });
    const server = createServer({
      rateLimitPerMinute: 0,
      billing,
      reverseRoots: [root],
      reverseCacheDir: join(scratch, "cache"),
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const response = await fetch(`${baseUrl}/api/reverse`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ path: root, cache: false }),
      });
      expect(response.status).toBe(400);
      await response.arrayBuffer();
      await vi.waitFor(async () => {
        expect(await store.countUsage(LOCAL_USER_ID, "architect_reverse_engineer", new Date(0))).toBe(1);
      });
    } finally {
      await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
      await billing.close();
    }
  }, 30_000);
});
