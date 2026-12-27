import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, describe, expect, it, vi } from "vitest";

import {
  MailTemplateError,
  TEMPLATE_IDS,
  createMailer,
  createMailerFromEnv,
  placeholdersFor,
  renderTemplate,
  type MailResult,
  type MailTemplateId,
} from "../src/mail";
import { createServer } from "../src/server";
import { PUBLIC_ORIGIN } from "../src/site-assets";

/**
 * One safe value per placeholder. `keyPrefix` is short on purpose: a real
 * prefix must not look like a whole credential, and the refusal test below
 * uses a full key instead.
 */
const SAFE: Record<string, string> = {
  name: "Ada",
  url: "https://studio.example.test",
  amount: "EUR 19.00",
  date: "2026-12-11",
  plan: "Pro",
  invoiceUrl: "https://studio.example.test/invoices/7",
  fromPlan: "Free",
  toPlan: "Pro",
  effectiveDate: "2026-12-11",
  keyName: "laptop",
  keyPrefix: "arch_live_ab",
  resetUrl: "https://studio.example.test/reset/abc",
  expiresInMinutes: "30",
  deletionDate: "2026-12-11",
};

function dataFor(id: MailTemplateId): Record<string, string> {
  return Object.fromEntries(placeholdersFor(id).en.map((name) => [name, SAFE[name] ?? `sample ${name}`]));
}

const tempDirs: string[] = [];

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "architect-mail-"));
  tempDirs.push(dir);
  return dir;
}

afterAll(async () => {
  for (const dir of tempDirs) await rm(dir, { recursive: true, force: true });
});

describe("mail templates", () => {
  it("ships seven messages, each in English and Turkish", () => {
    expect(TEMPLATE_IDS).toHaveLength(7);
    expect([...TEMPLATE_IDS].sort()).toEqual([
      "deletion_confirmed",
      "key_created",
      "key_revoked",
      "password_reset",
      "plan_change",
      "receipt",
      "welcome",
    ]);
  });

  it("renders every template in both languages with no placeholder left", () => {
    for (const id of TEMPLATE_IDS) {
      for (const locale of ["en", "tr"] as const) {
        const body = renderTemplate(id, locale, dataFor(id));
        expect(body.subject.length).toBeGreaterThan(0);
        expect(body.text.length).toBeGreaterThan(0);
        expect(body.subject).not.toContain("{{");
        expect(body.text).not.toContain("{{");
      }
    }
  });

  it("asks each language for the same placeholders", () => {
    for (const id of TEMPLATE_IDS) {
      const { en, tr } = placeholdersFor(id);
      expect([...tr].sort()).toEqual([...en].sort());
    }
  });

  it("writes real Turkish text, not the English one", () => {
    const en = renderTemplate("key_created", "en", dataFor("key_created"));
    const tr = renderTemplate("key_created", "tr", dataFor("key_created"));
    expect(en.subject).toContain("A new API key");
    expect(tr.subject).toContain("Yeni bir API anahtarı");
    expect(tr.text).not.toBe(en.text);
  });

  it("fails on a missing, empty or blank placeholder", () => {
    expect(() => renderTemplate("welcome", "en", { url: SAFE.url })).toThrowError(MailTemplateError);
    expect(() => renderTemplate("welcome", "en", { ...dataFor("welcome"), name: "" })).toThrowError(
      /needs a value for \{\{name\}\}/,
    );
    expect(() => renderTemplate("welcome", "tr", { ...dataFor("welcome"), name: "   " })).toThrowError(
      MailTemplateError,
    );
    try {
      renderTemplate("welcome", "en", {});
    } catch (error) {
      expect(error).toBeInstanceOf(MailTemplateError);
      expect((error as MailTemplateError).placeholder).toBe("name");
      expect((error as MailTemplateError).code).toBe("missing_placeholder");
    }
  });

  it("refuses to build a live sender without provider settings", () => {
    expect(() => createMailer({ mode: "live" })).toThrowError(/MAIL_MODE=live needs/);
  });

  it("picks capture when the provider settings are absent and live when all three are present", () => {
    expect(createMailerFromEnv({}).mode).toBe("capture");
    expect(
      createMailerFromEnv({
        MAIL_API_URL: "https://mail.example.test/send",
        MAIL_API_KEY: "test-key",
        MAIL_FROM: "hello@example.test",
      }).mode,
    ).toBe("live");
    expect(
      createMailerFromEnv({
        MAIL_MODE: "capture",
        MAIL_API_URL: "https://mail.example.test/send",
        MAIL_API_KEY: "test-key",
        MAIL_FROM: "hello@example.test",
      }).mode,
    ).toBe("capture");
  });
});

describe("mail delivery in live mode", () => {
  it("posts the rendered message to the provider with the configured key and sender", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const mail = createMailer({
      mode: "live",
      apiUrl: "https://mail.example.test/send",
      apiKey: "provider-test-key",
      from: "Architect Studio <hello@example.test>",
      fetch: async (input, init) => {
        calls.push({ url: String(input), init: init ?? {} });
        return new Response(JSON.stringify({ id: "msg_1" }), { status: 200 });
      },
    });

    const result = await mail.send({
      template: "welcome",
      locale: "en",
      to: "ada@example.test",
      data: dataFor("welcome"),
    });

    expect(result).toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://mail.example.test/send");
    expect(calls[0].init.method).toBe("POST");
    expect(calls[0].init.signal).toBeInstanceOf(AbortSignal);
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers.authorization).toBe("Bearer provider-test-key");
    expect(headers["content-type"]).toBe("application/json");
    const body = JSON.parse(String(calls[0].init.body)) as Record<string, string>;
    expect(body).toMatchObject({
      from: "Architect Studio <hello@example.test>",
      to: "ada@example.test",
    });
    expect(body.subject).toBe("Welcome to Architect Studio, Ada");
    expect(body.text).toContain("Your account is ready");
  });

  it("retries one time and succeeds when the second call works", async () => {
    let attempt = 0;
    const logs: unknown[] = [];
    const mail = createMailer({
      mode: "live",
      apiUrl: "https://mail.example.test/send",
      apiKey: "provider-test-key",
      from: "hello@example.test",
      log: (entry) => logs.push(entry),
      fetch: async () => {
        attempt += 1;
        if (attempt === 1) throw new TypeError("socket hang up");
        return new Response("{}", { status: 200 });
      },
    });

    const result = await mail.send({
      template: "welcome",
      locale: "tr",
      to: "ada@example.test",
      data: dataFor("welcome"),
    });
    expect(result).toEqual({ ok: true });
    expect(attempt).toBe(2);
    expect(logs).toHaveLength(0);
  });

  it("stops after two attempts and logs the template and code without personal data", async () => {
    const logs: { template: string; code: string; messageId: string }[] = [];
    const mail = createMailer({
      mode: "live",
      apiUrl: "https://mail.example.test/send",
      apiKey: "provider-test-key",
      from: "hello@example.test",
      log: (entry) => logs.push(entry),
      fetch: async () => {
        throw new TypeError("socket hang up");
      },
    });

    const result = await mail.send({
      template: "welcome",
      locale: "en",
      to: "ada@example.test",
      data: dataFor("welcome"),
    });
    expect(result).toEqual({ ok: false, code: "network_error" });
    expect(logs).toEqual([expect.objectContaining({ template: "welcome", code: "network_error" })]);
    expect(typeof logs[0].messageId).toBe("string");
    const logged = JSON.stringify(logs);
    expect(logged).not.toContain("ada@example.test");
    expect(logged).not.toContain("Ada");
  });

  it("aborts a hanging provider call at the timeout and reports network_error", async () => {
    let signal: AbortSignal | undefined;
    const mail = createMailer({
      mode: "live",
      apiUrl: "https://mail.example.test/send",
      apiKey: "provider-test-key",
      from: "hello@example.test",
      timeoutMs: 20,
      log: () => undefined,
      fetch: (_input, init) => {
        signal = init?.signal ?? undefined;
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        });
      },
    });

    const result = await mail.send({
      template: "welcome",
      locale: "en",
      to: "ada@example.test",
      data: dataFor("welcome"),
    });
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(result).toEqual({ ok: false, code: "network_error" });
  });

  it("returns the provider status after two failed responses", async () => {
    const mail = createMailer({
      mode: "live",
      apiUrl: "https://mail.example.test/send",
      apiKey: "provider-test-key",
      from: "hello@example.test",
      log: () => undefined,
      fetch: async () => new Response("busy", { status: 503 }),
    });

    const result: MailResult = await mail.send({
      template: "key_revoked",
      locale: "en",
      to: "ada@example.test",
      data: dataFor("key_revoked"),
    });
    expect(result).toEqual({ ok: false, code: "http_error", status: 503 });
  });
});

describe("mail delivery in capture mode", () => {
  it("writes one file with the message and locale", async () => {
    const dir = await tempDir();
    const mail = createMailer({ mode: "capture", captureDir: dir });

    const result = await mail.send({
      template: "receipt",
      locale: "tr",
      to: "ada@example.test",
      data: dataFor("receipt"),
    });
    expect(result.ok).toBe(true);

    const files = await readdir(dir);
    expect(files).toHaveLength(1);
    expect(files[0]).toMatch(/^\d{4}-\d{2}-\d{2}T.*-receipt-.*\.json$/);
    const written = JSON.parse(await readFile(join(dir, files[0]), "utf8")) as Record<string, string>;
    expect(written).toMatchObject({
      template: "receipt",
      locale: "tr",
      to: "ada@example.test",
    });
    expect(written.subject).toContain("makbuzun");
    expect(written.text).not.toContain("{{");
  });

  it("sends the welcome message when an account registers, in the request language", async () => {
    const dir = await tempDir();
    const server = createServer({
      rateLimitPerMinute: 0,
      auth: { sessionSecret: "test-session-secret" },
      mail: createMailer({ mode: "capture", captureDir: dir }),
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    try {
      const response = await fetch(`${baseUrl}/api/auth/register`, {
        method: "POST",
        headers: { "content-type": "application/json", "accept-language": "tr" },
        body: JSON.stringify({ email: "ada@example.test", password: "correct horse battery" }),
      });
      expect(response.status).toBe(201);

      // The send does not block the response, so the file appears a moment later.
      await vi.waitFor(async () => {
        expect(await readdir(dir)).toHaveLength(1);
      });

      const [file] = await readdir(dir);
      const written = JSON.parse(await readFile(join(dir, file), "utf8")) as Record<string, string>;
      expect(written).toMatchObject({
        template: "welcome",
        locale: "tr",
        to: "ada@example.test",
      });
      expect(written.subject).toContain("hoş geldin");
      expect(written.text).not.toContain("{{");
      // The link comes from PUBLIC_ORIGIN, never from the request Host header.
      expect(written.text).toContain(PUBLIC_ORIGIN);
      expect(written.text).not.toContain("127.0.0.1");
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });
});
