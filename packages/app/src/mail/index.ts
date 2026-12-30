/**
 * One transactional mail sender for the whole server.
 *
 * Two modes, one interface:
 * - `live` posts to the provider's HTTP API with `MAIL_API_URL`, `MAIL_API_KEY`
 *   and `MAIL_FROM`. There is no hand-written fake of the provider; the test
 *   seam is the injected `fetch`, so a test reads the exact bytes that would
 *   leave the process.
 * - `capture` writes the message to `.mail-out/` as JSON. It exists for the
 *   template tests and for `pnpm dev`; it is not the production path.
 *
 * A rendered body may never carry a credential. A value that looks like an API
 * key, a session token or a password digest is refused before any request is
 * made, and a failed delivery is logged with the template and a code only —
 * never an address, a name or a token.
 */

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import pRetry from "p-retry";

import { BRAND } from "../brand";
import { logger } from "../logger";
import { captureError } from "../observability";

import {
  TEMPLATES,
  type MailLocale,
  type MailTemplateId,
  type TemplateBody,
  placeholdersOf,
} from "./templates";

export type MailMode = "live" | "capture";

export interface MailMessage {
  template: MailTemplateId;
  locale: MailLocale;
  /** Recipient address; never written to a log. */
  to: string;
  /** Values for the `{{placeholders}}`; a missing or empty one is an error. */
  data?: Record<string, string>;
}

export type MailFailureCode =
  | "secret_in_message"
  | "http_error"
  | "network_error"
  | "capture_write_failed";

export type MailResult =
  | { ok: true; id?: string }
  | { ok: false; code: MailFailureCode; status?: number };

export interface MailSender {
  readonly mode: MailMode;
  send(message: MailMessage): Promise<MailResult>;
}

export interface MailLogEntry {
  template: string;
  code: string;
  /** Ties a delivery failure to the send call; never carries personal data. */
  messageId: string;
}

export interface MailerOptions {
  mode: MailMode;
  from?: string;
  apiUrl?: string;
  apiKey?: string;
  /** Test seam: the real `fetch` by default. */
  fetch?: typeof fetch;
  /** Upper bound for one provider call (default 10 s). */
  timeoutMs?: number;
  /** Where `capture` writes; default `<cwd>/.mail-out`. */
  captureDir?: string;
  now?: () => Date;
  /** Defaults to the process logger; a test injects its own recorder. */
  log?: (entry: MailLogEntry) => void;
}

/** A missing or empty placeholder is a bug in the caller, not a delivery error. */
export class MailTemplateError extends Error {
  readonly code = "missing_placeholder";
  constructor(
    readonly template: string,
    readonly placeholder: string,
  ) {
    super(`Template ${template} needs a value for {{${placeholder}}}.`);
    this.name = "MailTemplateError";
  }
}

const SECRET_SHAPES: readonly RegExp[] = [
  /arch_live_[A-Za-z0-9_-]{20,}/,
  /scrypt\$\d+\$\d+\$\d+\$[0-9a-f]+\$[0-9a-f]+/,
  /^[A-Za-z0-9_-]{43}$/, // a 32-byte base64url token: the session cookie value
  /\bBearer\s+[A-Za-z0-9._-]{20,}/i,
];

/** Renders one language of a template; throws when a placeholder has no value. */
export function renderTemplate(
  template: MailTemplateId,
  locale: MailLocale,
  data: Record<string, string> = {},
): TemplateBody {
  const bodies = TEMPLATES[template];
  if (!bodies) throw new Error(`Unknown mail template: ${template}`);
  const body = bodies[locale];
  if (!body) throw new Error(`Template ${template} has no ${locale} text.`);

  const render = (text: string): string =>
    text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
      const value = data[name];
      if (typeof value !== "string" || value.trim() === "") {
        throw new MailTemplateError(template, name);
      }
      return value;
    });

  return { subject: render(body.subject), text: render(body.text) };
}

/** True when any rendered part or supplied value looks like a credential. */
function carriesSecret(parts: readonly string[]): boolean {
  return parts.some((value) => SECRET_SHAPES.some((shape) => shape.test(value)));
}

function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
      .replace(/^-+/, "")
      .replace(/-+$/, "")
      .slice(0, 60) || "message"
  );
}

function stamp(date: Date): string {
  return date.toISOString().replace(/[:.]/g, "-");
}

export function createMailer(options: MailerOptions): MailSender {
  const mode = options.mode;
  const doFetch = options.fetch ?? fetch;
  const timeoutMs = options.timeoutMs ?? 10_000;
  const now = options.now ?? (() => new Date());
  const captureDir = options.captureDir ?? join(process.cwd(), ".mail-out");
  const log =
    options.log ??
    ((entry: MailLogEntry) =>
      logger.error({ messageId: entry.messageId, template: entry.template, code: entry.code }, "mail delivery failed"));

  if (mode === "live") {
    const missing = ["apiUrl", "apiKey", "from"].filter(
      (key) => !options[key as "apiUrl" | "apiKey" | "from"]?.trim(),
    );
    if (missing.length > 0) {
      throw new Error(`MAIL_MODE=live needs ${missing.join(", ")}. Set MAIL_API_URL, MAIL_API_KEY and MAIL_FROM.`);
    }
  }

  async function capture(message: MailMessage, body: TemplateBody, at: Date, messageId: string): Promise<MailResult> {
    const file = `${stamp(at)}-${message.template}-${slug(body.subject)}.json`;
    try {
      await mkdir(captureDir, { recursive: true });
      await writeFile(
        join(captureDir, file),
        `${JSON.stringify({ template: message.template, locale: message.locale, to: message.to, ...body, at: at.toISOString() }, null, 2)}\n`,
        "utf8",
      );
      return { ok: true, id: file };
    } catch {
      log({ template: message.template, code: "capture_write_failed", messageId });
      void captureError(new Error("mail capture failed: capture_write_failed"), {
        source: "mail",
        route: "mail.send",
        method: "POST",
        statusCode: 500,
        messageId,
        template: message.template,
        code: "capture_write_failed",
      });
      return { ok: false, code: "capture_write_failed" };
    }
  }

  async function deliver(message: MailMessage, body: TemplateBody, messageId: string): Promise<MailResult> {
    let code: MailFailureCode = "network_error";
    let status: number | undefined;

    /**
     * One attempt. A refused send is thrown so the retry helper sees a failure;
     * the reason is kept outside, in `code` and `status`, so the caller reads
     * exactly what it read before.
     */
    const attempt = async (): Promise<void> => {
      try {
        const response = await doFetch(options.apiUrl!, {
          method: "POST",
          headers: {
            authorization: `Bearer ${options.apiKey}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            from: options.from,
            to: message.to,
            subject: body.subject,
            text: body.text,
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (response.ok) return;
        status = response.status;
        code = "http_error";
      } catch {
        code = "network_error";
      }
      throw new Error("mail delivery failed");
    };

    try {
      // Two attempts in total and no wait between them: a provider blip should
      // not lose a welcome message, and an outage should not hold the request
      // for a second round.
      await pRetry(attempt, { retries: 1, minTimeout: 0, factor: 1 });
      return { ok: true };
    } catch {
      // Template and code only: an address, a name or a token must never appear.
      log({ template: message.template, code, messageId });
      void captureError(new Error(`mail delivery failed: ${code}`), {
        source: "mail",
        route: "mail.send",
        method: "POST",
        statusCode: status ?? 503,
        messageId,
        template: message.template,
        code,
      });
      return { ok: false, code, ...(status !== undefined ? { status } : {}) };
    }
  }

  return {
    mode,

    async send(message) {
      const messageId = randomUUID();
      const body = renderTemplate(message.template, message.locale, message.data ?? {});
      if (carriesSecret([body.subject, body.text, ...Object.values(message.data ?? {})])) {
        log({ template: message.template, code: "secret_in_message", messageId });
        void captureError(new Error("mail refused: secret_in_message"), {
          source: "mail",
          route: "mail.send",
          method: "POST",
          statusCode: 400,
          messageId,
          template: message.template,
          code: "secret_in_message",
        });
        return { ok: false, code: "secret_in_message" };
      }
      const at = now();
      return mode === "capture" ? capture(message, body, at, messageId) : deliver(message, body, messageId);
    },
  };
}

/**
 * Reads the environment. `MAIL_MODE` defaults to `live` when an address and a
 * key are present and to `capture` otherwise, so a development process writes
 * files instead of calling a provider it cannot reach.
 */
export function createMailerFromEnv(env: NodeJS.ProcessEnv = process.env, overrides: Partial<MailerOptions> = {}): MailSender {
  const apiUrl = env.MAIL_API_URL?.trim() || undefined;
  const apiKey = env.MAIL_API_KEY?.trim() || undefined;
  const rawFrom = env.MAIL_FROM?.trim() || undefined;
  // A bare address gets the brand's sender name; an explicit "Name <addr>" is kept.
  const from = rawFrom && !rawFrom.includes("<") ? `${BRAND.mailFromName} <${rawFrom}>` : rawFrom;
  const requested = env.MAIL_MODE?.trim().toLowerCase();
  const mode: MailMode =
    requested === "live" ? "live" : requested === "capture" ? "capture" : apiUrl && apiKey && from ? "live" : "capture";
  return createMailer({ mode, apiUrl, apiKey, from, ...overrides });
}

/** A placeholder set, for the template parity test. */
export function placeholdersFor(template: MailTemplateId): { en: string[]; tr: string[] } {
  const entry = TEMPLATES[template];
  return { en: placeholdersOf(entry.en), tr: placeholdersOf(entry.tr) };
}

export { TEMPLATE_IDS, type MailTemplateId, type MailLocale } from "./templates";
