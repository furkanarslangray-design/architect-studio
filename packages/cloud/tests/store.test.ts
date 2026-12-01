import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";

import {
  DEFAULT_PRESIGN_SECONDS,
  MAX_PRESIGN_SECONDS,
  PACKAGE_NAME,
  cloudPackage,
  createMemoryStore,
  createS3Store,
  createStoreFromEnv,
  packageKey,
  presignTtlSeconds,
  storePackage,
} from "../src";

const SHA = "a".repeat(64);
const FIXED_NOW = 1_700_000_000_000;

function readable(bytes: Buffer): Readable {
  return Readable.from([bytes]);
}

/** Records every command the SDK would have sent, and answers `head` itself. */
function recordingSend(head: () => { ContentLength?: number } | Error) {
  const sent: { name: string; input: Record<string, unknown> }[] = [];
  const send = async (command: unknown) => {
    const { constructor, input } = command as {
      constructor: { name: string };
      input: Record<string, unknown>;
    };
    sent.push({ name: constructor.name, input });
    if (constructor.name === "HeadObjectCommand") {
      const answer = head();
      if (answer instanceof Error) throw answer;
      return answer;
    }
    return {};
  };
  return { sent, send };
}

function notFoundError(): Error {
  const error = new Error("The specified key does not exist") as Error & {
    name: string;
    $metadata: { httpStatusCode: number };
  };
  error.name = "NotFound";
  error.$metadata = { httpStatusCode: 404 };
  return error;
}

describe("cloud package", () => {
  it("exposes its package identity", () => {
    expect(PACKAGE_NAME).toBe("cloud");
    expect(cloudPackage).toEqual({ name: "cloud", root: "packages/cloud" });
  });

  it("round-trips a package through the memory store and dedupes a repeat", async () => {
    const store = createMemoryStore({ now: () => FIXED_NOW });
    const bytes = Buffer.from("PK\u0003\u0004 package payload");

    const first = await storePackage(store, {
      userId: "local-user",
      sha256: SHA,
      bytes: bytes.length,
      body: readable(bytes),
    });
    expect(first.deduped).toBe(false);
    expect(first.key).toBe(`packages/local-user/${SHA}.zip`);
    expect(first.bytes).toBe(bytes.length);
    expect(first.downloadUrl).toContain(`memory://packages/packages/local-user/${SHA}.zip`);
    expect(first.downloadUrl).toContain(`expires=${Math.floor(FIXED_NOW / 1000) + DEFAULT_PRESIGN_SECONDS}`);
    expect(Date.parse(first.expiresAt)).toBeGreaterThan(FIXED_NOW);
    expect(await store.head(packageKey("local-user", SHA))).toEqual({ size: bytes.length });

    // Second generation of the same bytes: head hits, put is skipped.
    let uploaded = 0;
    const watched = {
      ...store,
      put: async (...args: Parameters<typeof store.put>) => {
        uploaded += 1;
        return store.put(...args);
      },
    };
    const second = await storePackage(watched, {
      userId: "local-user",
      sha256: SHA,
      bytes: bytes.length,
      body: readable(bytes),
    });
    expect(second.deduped).toBe(true);
    expect(uploaded).toBe(0);
    expect(second.bytes).toBe(bytes.length);
    expect(second.downloadUrl).toBe(first.downloadUrl);
  });

  it("keeps tenants and bytes apart by key", () => {
    expect(packageKey("alice", SHA)).not.toBe(packageKey("bob", SHA));
    expect(packageKey("alice", SHA)).not.toBe(packageKey("alice", "b".repeat(64)));
    // A subject can never add a path segment of its own.
    expect(packageKey("../../etc", SHA)).toContain("packages/.._.._etc/");
  });

  it("sends the documented put and head commands, and treats a miss as absent", async () => {
    const { sent, send } = recordingSend(() => notFoundError());
    const store = createS3Store({
      endpoint: "https://r2.example.test",
      bucket: "architect",
      accessKeyId: "key",
      secretAccessKey: "secret",
      send,
    });

    const bytes = Buffer.from("123456789");
    await store.put(`packages/u/${SHA}.zip`, bytes, { contentType: "application/zip", contentLength: bytes.length });
    expect(sent[0]).toMatchObject({
      name: "PutObjectCommand",
      input: {
        Bucket: "architect",
        Key: `packages/u/${SHA}.zip`,
        ContentType: "application/zip",
        ContentLength: 9,
        ContentDisposition: 'attachment; filename="agent-package.zip"',
        CacheControl: "private, max-age=0",
      },
    });

    expect(await store.head(`packages/u/${SHA}.zip`)).toBeUndefined();
    expect(sent[1]).toMatchObject({ name: "HeadObjectCommand", input: { Bucket: "architect" } });
  });

  it("reports the stored size on a head hit and skips the upload", async () => {
    const { sent, send } = recordingSend(() => ({ ContentLength: 231_884 }));
    const store = createS3Store({
      endpoint: "https://r2.example.test",
      bucket: "architect",
      accessKeyId: "key",
      secretAccessKey: "secret",
      send,
    });

    const result = await storePackage(store, {
      userId: "u",
      sha256: SHA,
      bytes: 999,
      body: Buffer.from("ignored"),
    });
    expect(result.deduped).toBe(true);
    expect(result.bytes).toBe(231_884);
    expect(sent.map((command) => command.name)).toEqual(["HeadObjectCommand"]);
  });

  it("presigns a path-style GET and caps the lifetime at seven days", async () => {
    const { send } = recordingSend(() => ({ ContentLength: 0 }));
    const store = createS3Store({
      endpoint: "https://r2.example.test",
      bucket: "architect",
      accessKeyId: "key",
      secretAccessKey: "secret",
      send,
    });

    const url = new URL(
      await store.presignGet(`packages/u/${SHA}.zip`, {
        expiresInSeconds: MAX_PRESIGN_SECONDS * 2,
        downloadName: "agent-package.zip",
      }),
    );
    expect(url.protocol).toBe("https:");
    expect(url.host).toBe("r2.example.test");
    expect(url.pathname).toBe(`/architect/packages/u/${SHA}.zip`);
    expect(url.searchParams.get("X-Amz-Expires")).toBe(String(MAX_PRESIGN_SECONDS));
    expect(url.searchParams.get("X-Amz-Signature")).toBeTruthy();
    expect(url.searchParams.get("response-content-disposition")).toBe('attachment; filename="agent-package.zip"');
  });

  it("stays disabled without S3_BUCKET and refuses a half-configured bucket", () => {
    expect(createStoreFromEnv({})).toBeUndefined();
    expect(createStoreFromEnv({ S3_BUCKET: "   " })).toBeUndefined();
    expect(() => createStoreFromEnv({ S3_BUCKET: "architect" })).toThrow(/S3_ENDPOINT/);
  });

  it("reads the presign lifetime from the environment, clamped", () => {
    expect(presignTtlSeconds({})).toBe(DEFAULT_PRESIGN_SECONDS);
    expect(presignTtlSeconds({ S3_PRESIGN_TTL_SECONDS: "120" })).toBe(120);
    expect(presignTtlSeconds({ S3_PRESIGN_TTL_SECONDS: "999999999" })).toBe(MAX_PRESIGN_SECONDS);
    expect(presignTtlSeconds({ S3_PRESIGN_TTL_SECONDS: "not-a-number" })).toBe(DEFAULT_PRESIGN_SECONDS);
  });
});
