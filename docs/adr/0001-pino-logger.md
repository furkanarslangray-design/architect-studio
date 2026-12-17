# ADR 0001: Pino logger, request ids and secret redaction

## Context

The server, queue, jobs and mail sender share one process. Plain text logs
cannot tie an error to a request or a background job, and a single accidental
credential field would leak into log storage. The app already depends on pino
(`^10.4.0`); no new dependency is allowed.

## Decision

- Use pino with a synchronous stdout destination and one JSON object per line.
- Add base fields `service`, `env`, `version` and `pid`.
- Read `LOG_LEVEL`; defaults are `silent` in tests, `debug` in development and
  `info` otherwise.
- Read `x-request-id` or generate a UUID per HTTP request, echo it as the
  `x-request-id` response header and bind it with `logger.child({ requestId })`.
  Log a failed request once in the central handler with `err`, `code` and
  `status`.
- Redact known keys and header paths with pino `redact`, and redact
  `*_KEY` / `*_SECRET` / `*_TOKEN` and camelCase secret keys at any depth in
  the log formatter.
- Log `jobId` for reverse jobs and queue timeouts, and `messageId` for mail
  failures. Flush the logger when the server closes.

## Consequences

- Logs are machine-readable without a pretty printer; `pino-pretty` stays out
  of the dependency tree.
- Tests stay quiet by default and can capture output through an injected
  destination.
- Secret-shaped fields do not reach output even when their name is new.
- The contract is documented in [`../reference/logging.md`](../reference/logging.md).

## Status

Accepted.
