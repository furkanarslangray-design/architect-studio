/**
 * Object storage for generated packages: S3, R2, MinIO and an in-memory store.
 *
 * A generated ZIP is content-addressed inside its tenant
 * (`packages/{userId}/{sha256}.zip`), so generating the same architecture twice
 * costs one `head` instead of a second upload. Downloads are presigned and
 * short-lived: the bucket stays private and the URL is a bearer credential that
 * must never be logged.
 *
 * The AWS SDK is `require`d inside `createS3Store` only: the memory store, the
 * sqlite/memory deployment and every offline test never load it.
 */

import { LruCache, trimTrailingSlashes } from "@architect-studio/core";

export interface ObjectStore {
  put(
    key: string,
    body: NodeJS.ReadableStream | Buffer,
    opts: { contentType: string; contentLength: number },
  ): Promise<void>;
  presignGet(key: string, opts: { expiresInSeconds: number; downloadName?: string }): Promise<string>;
  head(key: string): Promise<{ size: number } | undefined>;
}

/** Every download URL we hand out lives one day by default. */
export const DEFAULT_PRESIGN_SECONDS = 24 * 60 * 60;
/** S3 rejects anything longer than seven days, so the cap is a hard one. */
export const MAX_PRESIGN_SECONDS = 7 * 24 * 60 * 60;

const DOWNLOAD_NAME = "agent-package.zip";
const MEMORY_MAX_ENTRIES = 32;

/** Keeps a requested lifetime inside `[1, MAX_PRESIGN_SECONDS]`. */
export function clampPresignSeconds(value: number | undefined): number {
  const requested =
    Number.isFinite(value) && (value as number) > 0 ? Math.floor(value as number) : DEFAULT_PRESIGN_SECONDS;
  return Math.min(requested, MAX_PRESIGN_SECONDS);
}

/** `S3_PRESIGN_TTL_SECONDS`, clamped; unset or junk means one day. */
export function presignTtlSeconds(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.S3_PRESIGN_TTL_SECONDS?.trim();
  return clampPresignSeconds(raw ? Number(raw) : undefined);
}

/**
 * Key layout: `packages/{userId}/{sha256}.zip`. The user id is sanitized so a
 * subject can never introduce a path segment of its own.
 */
export function packageKey(userId: string, sha256: string): string {
  const segment = userId.replace(/[^A-Za-z0-9._-]/g, "_");
  return `packages/${segment}/${sha256}.zip`;
}

export interface StorePackageInput {
  userId: string;
  sha256: string;
  bytes: number;
  body: NodeJS.ReadableStream | Buffer;
  expiresInSeconds?: number;
  downloadName?: string;
}

export interface StoredPackage {
  key: string;
  sha256: string;
  bytes: number;
  downloadUrl: string;
  expiresAt: string;
  /** True when the same bytes were already stored for this tenant. */
  deduped: boolean;
}

/**
 * Uploads unless the object is already there, then presigns a download.
 * Skipping the upload also leaves `body` unconsumed, which is what saves the
 * CPU and bandwidth on a repeated generation.
 */
export async function storePackage(store: ObjectStore, input: StorePackageInput): Promise<StoredPackage> {
  const key = packageKey(input.userId, input.sha256);
  const existing = await store.head(key);
  if (!existing) {
    await store.put(key, input.body, { contentType: "application/zip", contentLength: input.bytes });
  }
  const expiresInSeconds = clampPresignSeconds(input.expiresInSeconds);
  const downloadUrl = await store.presignGet(key, {
    expiresInSeconds,
    downloadName: input.downloadName ?? DOWNLOAD_NAME,
  });
  return {
    key,
    sha256: input.sha256,
    bytes: existing?.size ?? input.bytes,
    downloadUrl,
    expiresAt: new Date(Date.now() + expiresInSeconds * 1000).toISOString(),
    deduped: Boolean(existing),
  };
}

export interface S3StoreOptions {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** Defaults to `auto`, which is what Cloudflare R2 wants. */
  region?: string;
  /** Test seam: replaces the SDK client's `send`, so no socket is opened. */
  send?: (command: unknown) => Promise<unknown>;
}

function required(value: string, name: string): string {
  const trimmed = value?.trim();
  if (!trimmed) throw new Error(`${name} is required for the S3 object store.`);
  return trimmed;
}

function isNotFound(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { name?: string; code?: string; $metadata?: { httpStatusCode?: number } };
  return (
    candidate.name === "NotFound" ||
    candidate.name === "NoSuchKey" ||
    candidate.code === "NotFound" ||
    candidate.$metadata?.httpStatusCode === 404
  );
}

export function createS3Store(options: S3StoreOptions): ObjectStore {
  const bucket = required(options.bucket, "bucket");
  const endpoint = required(options.endpoint, "endpoint");
  const sdk = require("@aws-sdk/client-s3") as typeof import("@aws-sdk/client-s3");
  const { getSignedUrl } = require("@aws-sdk/s3-request-presigner") as typeof import(
    "@aws-sdk/s3-request-presigner"
  );

  const client = new sdk.S3Client({
    endpoint,
    region: options.region?.trim() || "auto",
    // R2 and MinIO only serve virtual-host style URLs with their own hostnames.
    forcePathStyle: true,
    // SigV4 signs a streamed body in fixed-size chunks and only the last chunk
    // may be shorter than 8 KiB. JSZip emits whatever chunk its deflate produces
    // (often a few hundred bytes), which a real S3 rejects with
    // `InvalidChunkSizeError`; asking the SDK to buffer the request fixes that
    // without holding the whole archive: it slices 64 KiB at a time.
    requestStreamBufferSize: 64 * 1024,
    credentials: {
      accessKeyId: required(options.accessKeyId, "accessKeyId"),
      secretAccessKey: required(options.secretAccessKey, "secretAccessKey"),
    },
  });
  const send = options.send ?? ((command: unknown) => client.send(command as never));

  return {
    async put(key, body, putOptions) {
      await send(
        new sdk.PutObjectCommand({
          Bucket: bucket,
          Key: key,
          // Node's PutObjectCommand streams a Readable without buffering it.
          Body: body as never,
          ContentType: putOptions.contentType,
          ContentLength: putOptions.contentLength,
          ContentDisposition: `attachment; filename="${DOWNLOAD_NAME}"`,
          CacheControl: "private, max-age=0",
        }),
      );
    },

    async head(key) {
      try {
        const result = (await send(new sdk.HeadObjectCommand({ Bucket: bucket, Key: key }))) as {
          ContentLength?: number;
        };
        return { size: Number(result.ContentLength ?? 0) };
      } catch (error) {
        if (isNotFound(error)) return undefined;
        throw error;
      }
    },

    async presignGet(key, presignOptions) {
      const expiresIn = clampPresignSeconds(presignOptions.expiresInSeconds);
      return getSignedUrl(
        client,
        new sdk.GetObjectCommand({
          Bucket: bucket,
          Key: key,
          ...(presignOptions.downloadName
            ? { ResponseContentDisposition: `attachment; filename="${presignOptions.downloadName}"` }
            : {}),
        }),
        { expiresIn },
      );
    },
  };
}

export interface MemoryStoreOptions {
  maxEntries?: number;
  now?: () => number;
  /** Prefix of the fake download URL; nothing serves it. */
  baseUrl?: string;
}

export function createMemoryStore(options: MemoryStoreOptions = {}): ObjectStore {
  const cache = new LruCache<string, Buffer>({
    maxEntries: options.maxEntries ?? MEMORY_MAX_ENTRIES,
    now: options.now,
  });
  const baseUrl = trimTrailingSlashes(options.baseUrl ?? "memory://packages");

  return {
    async put(key, body, putOptions) {
      const buffer = Buffer.isBuffer(body) ? Buffer.from(body) : Buffer.concat(await chunks(body));
      if (buffer.length !== putOptions.contentLength) {
        throw new Error(
          `put(${key}) received ${buffer.length} bytes but the caller declared ${putOptions.contentLength}.`,
        );
      }
      cache.set(key, buffer);
    },

    async head(key) {
      const stored = cache.get(key);
      return stored ? { size: stored.length } : undefined;
    },

    async presignGet(key, presignOptions) {
      const expiresInSeconds = clampPresignSeconds(presignOptions.expiresInSeconds);
      const query = new URLSearchParams({
        expires: String(Math.floor((options.now?.() ?? Date.now()) / 1000) + expiresInSeconds),
      });
      if (presignOptions.downloadName) query.set("download", presignOptions.downloadName);
      return `${baseUrl}/${key}?${query.toString()}`;
    },
  };
}

async function chunks(stream: NodeJS.ReadableStream): Promise<Buffer[]> {
  const out: Buffer[] = [];
  for await (const chunk of stream as AsyncIterable<Buffer | string>) {
    out.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return out;
}

/**
 * `S3_BUCKET` enables cloud storage; without it the caller keeps writing the
 * ZIP where it always did. A half-configured bucket fails loudly instead of
 * silently falling back to local files in a hosted deployment.
 */
export function createStoreFromEnv(env: NodeJS.ProcessEnv = process.env): ObjectStore | undefined {
  const bucket = env.S3_BUCKET?.trim();
  if (!bucket) return undefined;
  const missing = [
    ["S3_ENDPOINT", env.S3_ENDPOINT],
    ["S3_ACCESS_KEY_ID", env.S3_ACCESS_KEY_ID],
    ["S3_SECRET_ACCESS_KEY", env.S3_SECRET_ACCESS_KEY],
  ]
    .filter(([, value]) => !value?.trim())
    .map(([name]) => name);
  if (missing.length > 0) {
    throw new Error(`S3_BUCKET is set but ${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} missing.`);
  }
  return createS3Store({
    bucket,
    endpoint: env.S3_ENDPOINT ?? "",
    accessKeyId: env.S3_ACCESS_KEY_ID ?? "",
    secretAccessKey: env.S3_SECRET_ACCESS_KEY ?? "",
    region: env.S3_REGION?.trim() || undefined,
  });
}

export const PACKAGE_NAME = "cloud" as const;

export interface CloudPackageInfo {
  name: typeof PACKAGE_NAME;
  root: string;
}

export const cloudPackage: CloudPackageInfo = {
  name: PACKAGE_NAME,
  root: `packages/${PACKAGE_NAME}`,
};
