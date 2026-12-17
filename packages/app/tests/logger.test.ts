import type { AddressInfo } from "node:net";

import { describe, expect, it } from "vitest";

import {
  createLogger,
  flushLogger,
  isSensitiveKey,
  logger,
  resolveLevel,
  SERVICE_VERSION,
  type LoggerOptions,
} from "../src/logger";
import { createServer } from "../src/server";

function capture(options: LoggerOptions = {}) {
  const lines: string[] = [];
  const destination = {
    write(chunk: string) {
      lines.push(chunk);
    },
  };
  const log = createLogger({ env: { NODE_ENV: "production" }, destination, ...options });
  const parsed = () => lines.map((line) => JSON.parse(line) as Record<string, any>);
  return { log, lines, parsed };
}

describe("logger", () => {
  it("keeps the default level quiet in tests and picks one per environment", () => {
    expect(resolveLevel({ NODE_ENV: "test" })).toBe("silent");
    expect(resolveLevel({ NODE_ENV: "development" })).toBe("debug");
    expect(resolveLevel({ NODE_ENV: "production" })).toBe("info");
    expect(resolveLevel({})).toBe("info");
    expect(resolveLevel({ NODE_ENV: "test", LOG_LEVEL: "warn" })).toBe("warn");
    expect(logger.level).toBe("silent");
  });

  it("adds service, env, version and pid to every line", () => {
    const { log, parsed } = capture({ env: { NODE_ENV: "production" } });
    log.info({ ok: true }, "hello");
    const [line] = parsed();
    expect(line).toMatchObject({
      service: "architect-studio",
      env: "production",
      version: SERVICE_VERSION,
      pid: process.pid,
      ok: true,
      msg: "hello",
    });
  });

  it("redacts known keys, headers and suffix/camelCase secret fields at any depth", () => {
    const { log, lines } = capture();
    log.info(
      {
        password: "pw-value",
        token: "tok-value",
        accessToken: "access-value",
        refreshToken: "refresh-value",
        authorization: "Bearer secret-auth",
        cookie: "architect_session=secret-cookie",
        "set-cookie": "architect_session=secret-set-cookie",
        apiKey: "api-key-value",
        secret: "secret-value",
        DATABASE_URL: "postgres://user:pass@db/app",
        APP_DATABASE_URL: "postgres://app:pass@db/app",
        OPENAI_API_KEY: "sk-openai-value",
        MAIL_API_SECRET: "mail-secret-value",
        CUSTOM_TOKEN: "custom-token-value",
        nested: {
          headers: { authorization: "Bearer nested-auth", cookie: "nested-cookie" },
          deep: { twilioApiKey: "camel-key-value", webhookSecret: "camel-secret-value", resetToken: "camel-token-value" },
        },
        safe: "visible",
      },
      "redaction",
    );
    const raw = lines.join("");
    for (const secret of [
      "pw-value",
      "tok-value",
      "access-value",
      "refresh-value",
      "secret-auth",
      "secret-cookie",
      "secret-set-cookie",
      "api-key-value",
      "secret-value",
      "user:pass",
      "app:pass",
      "sk-openai-value",
      "mail-secret-value",
      "custom-token-value",
      "nested-auth",
      "nested-cookie",
      "camel-key-value",
      "camel-secret-value",
      "camel-token-value",
    ]) {
      expect(raw).not.toContain(secret);
    }
    const line = JSON.parse(lines.join("")) as Record<string, any>;
    expect(line.safe).toBe("visible");
    expect(line.OPENAI_API_KEY).toBe("[Redacted]");
    expect(line.nested.deep.resetToken).toBe("[Redacted]");
    expect(line.nested.headers.authorization).toBe("[Redacted]");
  });

  it("recognizes sensitive key names", () => {
    expect(isSensitiveKey("password")).toBe(true);
    expect(isSensitiveKey("OPENAI_API_KEY")).toBe(true);
    expect(isSensitiveKey("MY_SECRET")).toBe(true);
    expect(isSensitiveKey("refreshToken")).toBe(true);
    expect(isSensitiveKey("set-cookie")).toBe(true);
    expect(isSensitiveKey("requestId")).toBe(false);
    expect(isSensitiveKey("keyPrefix")).toBe(false);
    expect(isSensitiveKey("monkey")).toBe(false);
  });

  it("child logger binds requestId and error logs carry err, code and status", async () => {
    const { log, parsed } = capture();
    const child = log.child({ requestId: "req_child_1" });
    child.error({ err: new Error("boom"), code: "internal_error", status: 500 }, "request failed");
    const [line] = parsed();
    expect(line).toMatchObject({
      requestId: "req_child_1",
      code: "internal_error",
      status: 500,
      msg: "request failed",
    });
    expect(line.err).toMatchObject({ type: "Error", message: "boom" });
    expect(typeof line.err.stack).toBe("string");
    await expect(flushLogger(child)).resolves.toBeUndefined();
  });

  it("echoes x-request-id on the response and generates one when absent", async () => {
    const server = createServer({ rateLimitPerMinute: 0 });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const echoed = await fetch(`${baseUrl}/api/health`, { headers: { "x-request-id": "req_header_1" } });
      expect(echoed.headers.get("x-request-id")).toBe("req_header_1");

      const generated = await fetch(`${baseUrl}/api/health`);
      const id = generated.headers.get("x-request-id");
      expect(id).toMatch(/^[0-9a-f-]{36}$/);

      // A failed request keeps the header too, and its body is unchanged.
      const failed = await fetch(`${baseUrl}/api/does-not-exist`, { headers: { "x-request-id": "req_fail_1" } });
      expect(failed.status).toBe(404);
      expect(failed.headers.get("x-request-id")).toBe("req_fail_1");
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });
});
