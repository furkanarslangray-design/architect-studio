# Transactional email

One sender, seven messages, two languages. The sender is
`createMailer` in `packages/app/src/mail/index.ts`; each message is one file in
`packages/app/src/mail/templates/` with its English and Turkish text side by
side.

## Which event sends which message

| Event | Template | Wired? | Where it comes from |
|---|---|---|---|
| An account is created | `welcome` | yes | `POST /api/auth/register` |
| An API key is created | `key_created` | yes | `POST /api/keys` |
| An API key is revoked | `key_revoked` | yes | `DELETE /api/keys/{id}` |
| Payment succeeded | `receipt` | no | Polar webhook, P0.4 |
| Plan changed | `plan_change` | no | Polar webhook, P0.4 |
| Password reset asked | `password_reset` | no | `POST /api/auth/password/reset`, not built yet |
| Account deleted | `deletion_confirmed` | no | account deletion endpoint, P2.2 |

The three rows marked "no" already have a template and a test. The call site is
one line: `mail.send({ template, locale, to, data })` after the work succeeds.
A send never fails the request: the server calls it with `void … .catch(…)`.

## Template rules

- A placeholder is `{{name}}`. A missing, empty or blank value throws
  `MailTemplateError` (`code: "missing_placeholder"`) before anything is sent.
- Both languages of a message must use the same placeholders; a test checks it.
- The message is plain text plus a subject. No HTML, no vendor template syntax.

## Modes and settings

| Variable | Meaning |
|---|---|
| `MAIL_MODE` | `live` or `capture`. Unset: `live` when the three settings below are present, `capture` otherwise. |
| `MAIL_API_URL` | Provider send endpoint, called with `POST` and a JSON body. |
| `MAIL_API_KEY` | Sent as `Authorization: Bearer …`. Never logged. |
| `MAIL_FROM` | Sender shown to the recipient. |

`live` posts `{ from, to, subject, text }` to `MAIL_API_URL`. A failed delivery
is retried once. A second failure is logged as `{ template, code }` only:
never an address, a name or a token. Codes are `http_error` (with `status`),
`network_error` and `capture_write_failed`.

`capture` writes each message to `.mail-out/<time>-<template>-<subject>.json`
(relative to the working directory). It exists for template tests and for
`pnpm dev`, where no provider key is set. It is not the production path.

## Secrets are refused

Before any request, the rendered subject, the rendered body and every supplied
value are checked for a credential shape: an `arch_live_…` key, a `scrypt$…`
digest, a 43-character base64url token (the session cookie) or a `Bearer …`
value. A match answers `{ ok: false, code: "secret_in_message" }`, writes no
capture file, calls no provider and logs the template and the code only.

## At launch

The owner supplies `MAIL_API_URL`, `MAIL_API_KEY` and `MAIL_FROM` from the
provider's test mode first. The two unit test files run against the injected
`fetch` seam, so they prove the request bytes without a fake server. A real
send to a test address is the launch check.
