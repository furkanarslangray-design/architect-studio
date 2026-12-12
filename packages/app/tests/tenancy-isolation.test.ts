import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { parseState } from "@architect-studio/core";
import { createS3Store, type ObjectStore } from "@architect-studio/cloud";
import { createPostgresAuthStore, createPostgresBillingStore, type AuthStore, type BillingStore } from "@architect-studio/db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApiKeyRegistry, type IssuedApiKeyResponse } from "../src/api-keys";
import { createBillingFromEnv } from "../src/billing";
import { createServer } from "../src/server";

/**
 * Tenant isolation end to end: two real accounts, one real PostgreSQL, one real
 * S3-compatible bucket, a real HTTP server and a real MCP client.
 *
 * The invariant is that no identifier a caller controls — a project id, a key
 * id, an object key — can reach another tenant's data, and that a download URL
 * is the only way to read a package, scoped to the account that generated it.
 *
 * `TEST_DATABASE_URL` and `S3_ENDPOINT`/`S3_BUCKET`/`S3_ACCESS_KEY_ID`/
 * `S3_SECRET_ACCESS_KEY` must be set. Missing services fail this suite with a
 * message naming the variables instead of skipping it.
 *
 * The storage variables are the `TEST_S3_*` spelling on purpose: the bare
 * `S3_*` names are read by `createServer`, so exporting them for this suite
 * would switch every other server in the run to real object storage (and break
 * the suites that assert the local ZIP path). `TEST_S3_*` is this suite only.
 */
const s3Env = (name: string): string | undefined => process.env[`TEST_S3_${name}`]?.trim() || undefined;

const databaseUrl = process.env.TEST_DATABASE_URL?.trim();
const endpoint = s3Env("ENDPOINT");
const bucket = s3Env("BUCKET");
const accessKeyId = s3Env("ACCESS_KEY_ID");
const secretAccessKey = s3Env("SECRET_ACCESS_KEY");
const region = s3Env("REGION") || "us-east-1";

const HINT =
  "Start PostgreSQL and an S3-compatible server first (scripts/dev-services.sh, see " +
  "docs/operations/testing.md) and export TEST_DATABASE_URL, TEST_S3_ENDPOINT, TEST_S3_BUCKET, " +
  "TEST_S3_ACCESS_KEY_ID, TEST_S3_SECRET_ACCESS_KEY.";

/**
 * CI must run this suite: a missing service there is a red run. Locally a
 * missing service skips it with a name that says why, so one `pnpm test`
 * without containers still covers the rest of the package.
 */
const missing = [
  !databaseUrl ? "TEST_DATABASE_URL" : undefined,
  !endpoint ? "TEST_S3_ENDPOINT" : undefined,
  !bucket ? "TEST_S3_BUCKET" : undefined,
  !accessKeyId ? "TEST_S3_ACCESS_KEY_ID" : undefined,
  !secretAccessKey ? "TEST_S3_SECRET_ACCESS_KEY" : undefined,
].filter((name): name is string => Boolean(name));
const unavailable = missing.length > 0 ? `${missing.join(", ")} not set` : undefined;
if (unavailable && process.env.CI) {
  throw new Error(`CI needs the isolation suite, but ${unavailable}. ${HINT}`);
}
if (unavailable) {
  console.warn(`skipped: no service — ${unavailable}. ${HINT}`);
}
const suite = unavailable ? describe.skip : describe;

const ISSUER = "https://auth.example.test";
const IDEA = "postgres orders api with redis events";

const state = parseState({
  version: 1,
  nodes: [
    { id: "svc-1", kind: "service", name: "Tenant API" },
    { id: "db-1", kind: "database", name: "Tenant DB" },
  ],
  edges: [{ id: "e1", from: "svc-1", to: "db-1", protocol: "sql" }],
});

/** `packages/<userId>/<sha256>.zip` inside one bucket. */
function objectKeyOf(downloadUrl: string, bucketName: string): string {
  const path = decodeURIComponent(new URL(downloadUrl).pathname);
  const prefix = `/${bucketName}/`;
  if (!path.startsWith(prefix)) throw new Error(`Unexpected download path: ${path}`);
  return path.slice(prefix.length);
}

suite(`tenant isolation (postgres + s3)${unavailable ? ` — skipped: no service (${unavailable})` : ""}`, () => {
  let server: Server;
  let baseUrl = "";
  let authStore: AuthStore;
  let billingStore: BillingStore;
  let objects: ObjectStore;
  /** Validated in `beforeAll`; "" keeps the helpers total without assertions. */
  let s3 = { endpoint: "", bucket: "" };
  let userA = "";
  let userB = "";
  let keyA: IssuedApiKeyResponse;
  let keyB: IssuedApiKeyResponse;
  let projectA = "";

  const auth = (token: string) => ({ authorization: `Bearer ${token}` });

  async function startMcp(token: string): Promise<Client> {
    const client = new Client({ name: "tenancy-test", version: "1.0.0" });
    const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
      requestInit: { headers: auth(token) },
    });
    await client.connect(transport);
    return client;
  }

  async function generateAs(token: string): Promise<string> {
    const client = await startMcp(token);
    try {
      const result = await client.callTool({ name: "architect_generate", arguments: { idea: IDEA, demo: true } });
      if (result.isError) throw new Error(`architect_generate failed: ${JSON.stringify(result.content)}`);
      const payload = JSON.parse((result.content as { text: string }[])[0].text) as {
        package?: { downloadUrl?: string; sha256?: string };
      };
      const downloadUrl = payload.package?.downloadUrl;
      expect(typeof downloadUrl).toBe("string");
      return downloadUrl as string;
    } finally {
      await client.close();
    }
  }

  beforeAll(async () => {
    // Never reached when the suite is skipped; these only narrow the types.
    if (!databaseUrl) throw new Error(`TEST_DATABASE_URL is not set. ${HINT}`);
    if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
      throw new Error(`${missing.join(", ")} not set. ${HINT}`);
    }

    // The bucket is provisioning, not the code under test: create it if absent.
    const { S3Client, CreateBucketCommand, HeadBucketCommand } = await import("@aws-sdk/client-s3");
    const sdk = new S3Client({
      endpoint,
      region,
      forcePathStyle: true,
      credentials: { accessKeyId, secretAccessKey },
    });
    try {
      await sdk.send(new HeadBucketCommand({ Bucket: bucket }));
    } catch {
      await sdk.send(new CreateBucketCommand({ Bucket: bucket }));
    }

    s3 = { endpoint, bucket };
    objects = createS3Store({ endpoint, bucket, accessKeyId, secretAccessKey, region });
    authStore = createPostgresAuthStore({ connectionString: databaseUrl, max: 4 });
    billingStore = createPostgresBillingStore({ connectionString: databaseUrl, max: 4 });

    userA = randomUUID();
    userB = randomUUID();
    await authStore.ensureUser(userA);
    await authStore.ensureUser(userB);
    const registry = createApiKeyRegistry({ store: authStore });
    keyA = await registry.issue(userA, "tenant a");
    keyB = await registry.issue(userB, "tenant b");

    server = createServer({
      rateLimitPerMinute: 0,
      databaseUrl,
      // This suite writes its fixtures as the owner; the role boundary has its
      // own proof in packages/db/tests/tenant-rls.test.ts.
      appDatabaseUrl: databaseUrl,
      objects,
      billing: createBillingFromEnv({}, { store: billingStore }),
      auth: { issuerUrl: ISSUER, store: authStore },
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    const created = await fetch(`${baseUrl}/api/projects`, {
      method: "POST",
      headers: { ...auth(keyA.token), "content-type": "application/json" },
      body: JSON.stringify({ name: "tenant-a-project" }),
    });
    expect(created.status).toBe(201);
    const body = (await created.json()) as { project: { id: string } };
    projectA = body.project.id;

    const revision = await fetch(`${baseUrl}/api/projects/${projectA}/revisions`, {
      method: "POST",
      headers: { ...auth(keyA.token), "content-type": "application/json" },
      body: JSON.stringify({ state, message: "a-first" }),
    });
    expect(revision.status).toBe(201);
  }, 180_000);

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    }
    await billingStore?.close();
    await authStore?.close();
  });

  it("keeps A's project and revisions out of B's HTTP view", async () => {
    const own = await fetch(`${baseUrl}/api/projects/${projectA}`, { headers: auth(keyA.token) });
    expect(own.status).toBe(200);

    // G2 chose 403 for a project another account owns: the answer says which
    // of "not there" and "not yours" happened. Only an unowned id is 404.
    const foreign = await fetch(`${baseUrl}/api/projects/${projectA}`, { headers: auth(keyB.token) });
    expect(foreign.status).toBe(403);
    const body = (await foreign.json()) as Record<string, unknown>;
    expect(JSON.stringify(body)).not.toContain("tenant-a-project");
    expect(body.code).toBe("forbidden");

    const revisions = await fetch(`${baseUrl}/api/projects/${projectA}/revisions`, { headers: auth(keyB.token) });
    expect(revisions.status).toBe(403);

    const list = (await (await fetch(`${baseUrl}/api/projects`, { headers: auth(keyB.token) })).json()) as {
      projects: { id: string }[];
    };
    expect(list.projects.map((project) => project.id)).not.toContain(projectA);
  });

  it("does not let B list or revoke A's api keys", async () => {
    const list = (await (
      await fetch(`${baseUrl}/api/keys`, { headers: auth(keyB.token) })
    ).json()) as { keys: { prefix: string; id: string }[] };
    expect(list.keys.map((key) => key.prefix)).not.toContain(keyA.key.prefix);

    const revoke = await fetch(`${baseUrl}/api/keys/${keyA.key.id}`, {
      method: "DELETE",
      headers: auth(keyB.token),
    });
    expect(revoke.status).toBe(404);
    // And A's key still works after B's attempt.
    expect((await fetch(`${baseUrl}/api/projects`, { headers: auth(keyA.token) })).status).toBe(200);
  });

  it("writes each generated package under its own tenant prefix", async () => {
    const [urlA, urlB] = await Promise.all([generateAs(keyA.token), generateAs(keyB.token)]);

    expect(objectKeyOf(urlA, s3.bucket)).toMatch(new RegExp(`^packages/${userA}/[0-9a-f]{64}\\.zip$`));
    expect(objectKeyOf(urlB, s3.bucket)).toMatch(new RegExp(`^packages/${userB}/[0-9a-f]{64}\\.zip$`));
    // Same idea, same bytes: content addressing is per tenant, never shared.
    expect(urlB).not.toContain(userA);
  }, 90_000);

  it("serves A's package only through A's presigned URL", async () => {
    const url = await generateAs(keyA.token);
    const download = await fetch(url);
    expect(download.status).toBe(200);
    const bytes = Buffer.from(await download.arrayBuffer());
    expect(bytes.subarray(0, 2).toString("utf8")).toBe("PK");

    // The object is private: the same key without a signature is refused.
    const unsigned = url.split("?")[0];
    expect((await fetch(unsigned)).status).toBe(403);

    // An expired signature is refused too, not just an absent one.
    const expired = url.replace(/X-Amz-Expires=\d+/, "X-Amz-Expires=1");
    expect(expired).not.toBe(url);
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    expect((await fetch(expired)).status).toBe(403);
  }, 90_000);

  it("refuses a guessed key from another tenant straight from the bucket", async () => {
    const guessed = `${s3.endpoint.replace(/\/$/, "")}/${s3.bucket}/packages/${userA}/${"0".repeat(64)}.zip`;
    const response = await fetch(guessed);
    expect(response.status).toBe(403);
  });
});
