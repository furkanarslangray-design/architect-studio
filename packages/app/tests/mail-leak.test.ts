import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, describe, expect, it } from "vitest";

import { createMailer } from "../src/mail";

const tempDirs: string[] = [];

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "architect-mail-leak-"));
  tempDirs.push(dir);
  return dir;
}

afterAll(async () => {
  for (const dir of tempDirs) await rm(dir, { recursive: true, force: true });
});

const WELCOME = {
  name: "Ada",
  url: "https://studio.example.test",
};

/** A live key, a session token and a password digest: none may leave in mail. */
const SECRETS = {
  apiKey: `arch_live_${"a".repeat(43)}`,
  sessionToken: "B".repeat(43),
  passwordDigest: `scrypt$8192$8$1$${"c".repeat(32)}$${"d".repeat(128)}`,
  bearer: "Bearer eyJhbGciOiJIUzI1NiJ9.payload.signature-value-123",
};

describe("mail never carries a secret", () => {
  it("refuses a key, a session token, a digest or a bearer value before any request", async () => {
    for (const secret of Object.values(SECRETS)) {
      const calls: unknown[] = [];
      const logs: { template: string; code: string; messageId?: string }[] = [];
      const mail = createMailer({
        mode: "live",
        apiUrl: "https://mail.example.test/send",
        apiKey: "provider-test-key",
        from: "hello@example.test",
        log: (entry) => logs.push(entry),
        fetch: async (...args) => {
          calls.push(args);
          return new Response("{}", { status: 200 });
        },
      });

      const result = await mail.send({
        template: "welcome",
        locale: "en",
        to: "ada@example.test",
        data: { ...WELCOME, name: secret },
      });

      expect(result).toEqual({ ok: false, code: "secret_in_message" });
      expect(calls).toHaveLength(0);
      expect(logs).toEqual([expect.objectContaining({ template: "welcome", code: "secret_in_message" })]);
      expect(typeof logs[0].messageId).toBe("string");
      // The log itself must not repeat what it refused.
      expect(JSON.stringify(logs)).not.toContain(secret);
    }
  });

  it("writes no capture file for a message that carries a secret", async () => {
    const dir = await tempDir();
    const mail = createMailer({ mode: "capture", captureDir: dir, log: () => undefined });

    const result = await mail.send({
      template: "welcome",
      locale: "tr",
      to: "ada@example.test",
      data: { ...WELCOME, name: SECRETS.apiKey },
    });

    expect(result).toEqual({ ok: false, code: "secret_in_message" });
    expect(await readdir(dir)).toHaveLength(0);
  });

  it("still sends the same message when the values are ordinary", async () => {
    const calls: { init: RequestInit }[] = [];
    const mail = createMailer({
      mode: "live",
      apiUrl: "https://mail.example.test/send",
      apiKey: "provider-test-key",
      from: "hello@example.test",
      fetch: async (_input, init) => {
        calls.push({ init: init ?? {} });
        return new Response("{}", { status: 200 });
      },
    });

    const result = await mail.send({
      template: "welcome",
      locale: "en",
      to: "ada@example.test",
      data: WELCOME,
    });

    expect(result).toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    expect(String(calls[0].init.body)).not.toContain(SECRETS.apiKey);
  });
});
