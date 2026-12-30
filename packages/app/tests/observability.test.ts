import { afterEach, describe, expect, it, vi } from "vitest";

import type { AddressInfo } from "node:net";

import { createMemoryBillingStore } from "@architect-studio/billing";

import { createApiKeyRegistry } from "../src/api-keys";
import { createMemoryAuthStore } from "../src/auth-store";
import { createBillingFromEnv } from "../src/billing";
import { createMailer } from "../src/mail";
import { SERVICE_VERSION } from "../src/logger";
import { createServer } from "../src/server";
import {
  captureError,
  installProcessErrorHandlers,
  parseSentryDsn,
  resolveSampleRate,
  sanitizeErrorData,
} from "../src/observability";

const DSN = "https://public-key@o123.ingest.sentry.io/456";

interface FetchCall {
  url: string;
  init: RequestInit;
}

function sentryFetch(respond: () => Response | Promise<Response> = () => new Response("{}", { status: 200 })) {
  const calls: FetchCall[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init: init ?? {} });
    return respond();
  }) as typeof fetch;
  return { calls, fetchImpl };
}

function envelope(body: unknown) {
  const lines = String(body).split("\n");
  return {
    header: JSON.parse(lines[0]) as Record<string, any>,
    item: JSON.parse(lines[1]) as Record<string, any>,
    event: JSON.parse(lines[2]) as Record<string, any>,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete process.env.SENTRY_DSN;
  delete process.env.SENTRY_ENVIRONMENT;
  delete process.env.SENTRY_RELEASE;
  delete process.env.SENTRY_SAMPLE_RATE;
});

describe("error capture without a DSN", () => {
  it("is a silent no-op when SENTRY_DSN is unset", async () => {
    const { calls, fetchImpl } = sentryFetch();
    const log = { error: vi.fn() };
    await captureError(new Error("ignored"), { requestId: "req_no_dsn" }, {
      env: { NODE_ENV: "test" },
      fetchImpl,
      logger: log,
    });
    expect(calls).toHaveLength(0);
    expect(log.error).not.toHaveBeenCalled();
  });

  it("derives the envelope endpoint from http(s) DSNs and ignores invalid ones", () => {
    expect(parseSentryDsn(DSN)).toMatchObject({
      endpoint: "https://o123.ingest.sentry.io/api/456/envelope/",
      publicKey: "public-key",
      projectId: "456",
    });
    expect(parseSentryDsn("http://key@localhost:9000/prefix/7")).toMatchObject({
      endpoint: "http://localhost:9000/prefix/api/7/envelope/",
      publicKey: "key",
      projectId: "7",
    });
    expect(parseSentryDsn("ftp://key@example.test/1")).toBeUndefined();
    expect(parseSentryDsn("https://example.test/1")).toBeUndefined();
    expect(parseSentryDsn("not a url")).toBeUndefined();
  });
});

describe("Sentry envelope transport", () => {
  it("sends the correct URL, auth header, event fields and redacted secrets", async () => {
    const { calls, fetchImpl } = sentryFetch();
    const env = {
      NODE_ENV: "production",
      SENTRY_DSN: DSN,
      SENTRY_ENVIRONMENT: "staging",
      SENTRY_RELEASE: "architect-studio@9.9.9",
      MAIL_API_KEY: "super-secret-mail-key",
      OPENAI_API_KEY: "sk-secret-openai-key",
    };
    const error = new Error(
      "boom with super-secret-mail-key and postgres://user:pass@db.example.test/app",
    );
    await captureError(
      error,
      {
        requestId: "req_sentry_1",
        route: "/api/projects",
        method: "post",
        statusCode: 503,
        apiKey: "ctx-secret",
        headers: { authorization: "Bearer header-secret", cookie: "sid=cookie-secret" },
        nested: { deepToken: "deep-secret", safe: "visible" },
      },
      { env, fetchImpl },
    );

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://o123.ingest.sentry.io/api/456/envelope/");
    expect(calls[0].init.method).toBe("POST");
    const headers = new Headers(calls[0].init.headers);
    expect(headers.get("content-type")).toContain("application/json");
    const auth = headers.get("x-sentry-auth") ?? "";
    expect(auth).toContain("Sentry ");
    expect(auth).toContain("sentry_version=7");
    expect(auth).toContain("sentry_key=public-key");
    expect(auth).toContain(`sentry_client=architect-studio/${SERVICE_VERSION}`);

    const { header, item, event } = envelope(calls[0].init.body);
    expect(header.dsn).toContain("public-key@o123.ingest.sentry.io/456");
    expect(item.type).toBe("event");
    expect(event.event_id).toBe(header.event_id);
    expect(event).toMatchObject({
      environment: "staging",
      release: "architect-studio@9.9.9",
      requestId: "req_sentry_1",
      route: "/api/projects",
      method: "POST",
      statusCode: 503,
      version: SERVICE_VERSION,
      request: { method: "POST", url: "/api/projects" },
      tags: {
        requestId: "req_sentry_1",
        route: "/api/projects",
        method: "POST",
        statusCode: "503",
        version: SERVICE_VERSION,
        environment: "staging",
      },
    });
    expect(event.extra.nested.safe).toBe("visible");

    const raw = String(calls[0].init.body);
    for (const secret of [
      "super-secret-mail-key",
      "sk-secret-openai-key",
      "ctx-secret",
      "header-secret",
      "cookie-secret",
      "deep-secret",
      "user:pass",
    ]) {
      expect(raw).not.toContain(secret);
    }
    expect(raw).toContain("[Redacted]");
  });

  it("uses NODE_ENV and the service version when optional Sentry variables are unset", async () => {
    const { calls, fetchImpl } = sentryFetch();
    await captureError(
      new Error("defaults"),
      { requestId: "req_defaults", route: "/api/x", method: "GET", statusCode: 500 },
      { env: { NODE_ENV: "production", SENTRY_DSN: DSN }, fetchImpl },
    );
    expect(calls).toHaveLength(1);
    const { event } = envelope(calls[0].init.body);
    expect(event.environment).toBe("production");
    expect(event.release).toBe(`architect-studio@${SERVICE_VERSION}`);
    expect(event.version).toBe(SERVICE_VERSION);
  });

  it("does not reject the caller on a network failure and logs it once", async () => {
    const log = { error: vi.fn() };
    const calls: string[] = [];
    const failingFetch = (async (input: RequestInfo | URL) => {
      calls.push(String(input));
      throw new Error("network down");
    }) as typeof fetch;

    await expect(
      captureError(
        new Error("handled"),
        { requestId: "req_network_fail", route: "/api/x", method: "GET", statusCode: 500 },
        { env: { NODE_ENV: "test", SENTRY_DSN: DSN }, fetchImpl: failingFetch, logger: log },
      ),
    ).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(log.error).toHaveBeenCalledTimes(1);

    // A non-200 response is also swallowed and logged once.
    const { fetchImpl: errorFetch } = sentryFetch(() => new Response("nope", { status: 502 }));
    const secondLog = { error: vi.fn() };
    await expect(
      captureError(
        new Error("handled 2"),
        { requestId: "req_network_fail_2", route: "/api/x", method: "GET", statusCode: 500 },
        { env: { NODE_ENV: "test", SENTRY_DSN: DSN }, fetchImpl: errorFetch, logger: secondLog },
      ),
    ).resolves.toBeUndefined();
    expect(secondLog.error).toHaveBeenCalledTimes(1);
  });

  it("does not send the same error with the same requestId twice", async () => {
    const { calls, fetchImpl } = sentryFetch();
    const options = { env: { NODE_ENV: "test", SENTRY_DSN: DSN }, fetchImpl };
    const error = new Error("duplicate");
    const context = { requestId: "req_dedupe_1", route: "/api/x", method: "GET", statusCode: 500 };
    await captureError(error, context, options);
    await captureError(error, context, options);
    expect(calls).toHaveLength(1);

    // A different error on the same request is still reported.
    await captureError(new Error("different"), context, options);
    expect(calls).toHaveLength(2);

    // The same error on a different request is still reported.
    await captureError(error, { ...context, requestId: "req_dedupe_2" }, options);
    expect(calls).toHaveLength(3);
  });
});

describe("sampling", () => {
  it("parses SENTRY_SAMPLE_RATE and falls back to 1 for invalid values", () => {
    expect(resolveSampleRate({})).toBe(1);
    expect(resolveSampleRate({ SENTRY_SAMPLE_RATE: "0" })).toBe(0);
    expect(resolveSampleRate({ SENTRY_SAMPLE_RATE: "0.25" })).toBe(0.25);
    expect(resolveSampleRate({ SENTRY_SAMPLE_RATE: "1" })).toBe(1);
    expect(resolveSampleRate({ SENTRY_SAMPLE_RATE: "2" })).toBe(1);
    expect(resolveSampleRate({ SENTRY_SAMPLE_RATE: "-1" })).toBe(1);
    expect(resolveSampleRate({ SENTRY_SAMPLE_RATE: "nope" })).toBe(1);
  });

  it("sends no request when SENTRY_SAMPLE_RATE is 0", async () => {
    const { calls, fetchImpl } = sentryFetch();
    await captureError(new Error("never sampled"), { requestId: "req_sample_zero" }, {
      env: { NODE_ENV: "test", SENTRY_DSN: DSN, SENTRY_SAMPLE_RATE: "0" },
      fetchImpl,
      logger: { error: vi.fn() },
    });
    expect(calls).toHaveLength(0);
  });

  it("sends or drops events according to the sample rate", async () => {
    const sent = sentryFetch();
    await captureError(new Error("sampled in"), { requestId: "req_sample_in" }, {
      env: { NODE_ENV: "test", SENTRY_DSN: DSN, SENTRY_SAMPLE_RATE: "0.5" },
      fetchImpl: sent.fetchImpl,
      random: () => 0.49,
    });
    expect(sent.calls).toHaveLength(1);

    const dropped = sentryFetch();
    await captureError(new Error("sampled out"), { requestId: "req_sample_out" }, {
      env: { NODE_ENV: "test", SENTRY_DSN: DSN, SENTRY_SAMPLE_RATE: "0.5" },
      fetchImpl: dropped.fetchImpl,
      random: () => 0.5,
    });
    expect(dropped.calls).toHaveLength(0);

    // Invalid values behave like the default (send all).
    const fallback = sentryFetch();
    await captureError(new Error("invalid rate"), { requestId: "req_sample_bad" }, {
      env: { NODE_ENV: "test", SENTRY_DSN: DSN, SENTRY_SAMPLE_RATE: "bad" },
      fetchImpl: fallback.fetchImpl,
      random: () => 0.99,
    });
    expect(fallback.calls).toHaveLength(1);
  });
});

describe("process and mail bindings", () => {
  it("captures unhandledRejection through the installed process listener", async () => {
    const uninstall = installProcessErrorHandlers();
    const { calls, fetchImpl } = sentryFetch();
    vi.stubGlobal("fetch", fetchImpl);
    process.env.SENTRY_DSN = DSN;
    process.env.SENTRY_ENVIRONMENT = "test";

    try {
      const listener = process
        .listeners("unhandledRejection")
        .find((fn) => fn.name === "onUnhandledRejection");
      expect(listener).toBeTypeOf("function");
      (listener as (reason: unknown, promise: Promise<unknown>) => void)(
        new Error("unhandled rejection boom"),
        Promise.resolve(),
      );
      await vi.waitFor(() => expect(calls).toHaveLength(1));
      const { event } = envelope(calls[0].init.body);
      expect(event.exception.values[0].value).toContain("unhandled rejection boom");
      expect(event.tags.source).toBe("unhandledRejection");
      expect(event.environment).toBe("test");
    } finally {
      uninstall();
      installProcessErrorHandlers();
      delete process.env.SENTRY_DSN;
      delete process.env.SENTRY_ENVIRONMENT;
    }
  });

  it("captures mail delivery failures with messageId and code", async () => {
    const sentry = sentryFetch();
    vi.stubGlobal("fetch", sentry.fetchImpl);
    process.env.SENTRY_DSN = DSN;
    const mail = createMailer({
      mode: "live",
      apiUrl: "https://mail.example.test/send",
      apiKey: "provider-key",
      from: "hello@example.test",
      log: () => undefined,
      fetch: async () => {
        throw new Error("mail network down");
      },
    });

    try {
      const result = await mail.send({
        template: "welcome",
        locale: "en",
        to: "ada@example.test",
        data: { name: "Ada", url: "https://studio.example.test" },
      });
      expect(result).toMatchObject({ ok: false, code: "network_error" });
      await vi.waitFor(() => expect(sentry.calls).toHaveLength(1));
      const { event } = envelope(sentry.calls[0].init.body);
      expect(event.tags.source).toBe("mail");
      expect(event.tags.code).toBe("network_error");
      expect(typeof event.tags.messageId).toBe("string");
      expect(event.extra.template).toBe("welcome");
    } finally {
      delete process.env.SENTRY_DSN;
    }
  });


  it("captures HTTP 5xx responses with requestId, route, method and status", async () => {
    const userId = "55555555-5555-4555-8555-555555555555";
    const store = createMemoryBillingStore();
    store.seedUser(userId, "free");
    const billing = {
      ...createBillingFromEnv({}, { store }),
      planFor: async () => {
        throw new Error("http binding boom");
      },
    };
    const authStore = createMemoryAuthStore();
    await authStore.ensureUser(userId);
    const token = (await createApiKeyRegistry({ store: authStore }).issue(userId, "obs")).token;
    const reporter = vi.fn(async () => undefined);
    const server = createServer({
      rateLimitPerMinute: 0,
      billing,
      auth: { store: authStore },
      captureError: reporter,
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const response = await fetch(`${baseUrl}/api/me`, {
        headers: { authorization: `Bearer ${token}`, "x-request-id": "req_http_bind" },
      });
      expect(response.status).toBe(500);
      await vi.waitFor(() => expect(reporter).toHaveBeenCalledTimes(1));
      const [error, context] = reporter.mock.calls[0] as unknown as [unknown, Record<string, unknown>];
      expect((error as Error).message).toContain("http binding boom");
      expect(context).toMatchObject({
        requestId: "req_http_bind",
        route: "/api/me",
        method: "GET",
        statusCode: 500,
        source: "http",
      });
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });

  it("masks sensitive keys and values for standalone callers", () => {
    const sanitized = sanitizeErrorData(
      {
        password: "pw",
        OPENAI_API_KEY: "sk-test-value",
        safe: { text: "token is sk-test-value", visible: true },
      },
      { OPENAI_API_KEY: "sk-test-value" },
    ) as Record<string, any>;
    expect(sanitized.password).toBe("[Redacted]");
    expect(sanitized.OPENAI_API_KEY).toBe("[Redacted]");
    expect(sanitized.safe.visible).toBe(true);
    expect(JSON.stringify(sanitized)).not.toContain("sk-test-value");
  });
});
