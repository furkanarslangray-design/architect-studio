# Front-end contract

The interface the web package is built from. Every screen, token, string and request below is the
one in the code today; where the code has no answer yet, this document says so instead of inventing
one.

**The interface itself is batch P0.10 (Module 5).** This document is Module 1, P0.1. Nothing in
`packages/web` exists yet, and no screen ships until P0.10. P0.10 is done when every screen in this
file exists and its calls match the tables here.

Files this contract is read from:

- `packages/app/src/server.ts` — routes, status codes, response bodies and headers.
- `packages/app/src/contract.ts` — the zod schemas the contract tests enforce.
- `packages/app/src/auth.ts` — the `Authorization` header and the local single-user mode.
- `packages/billing/src/entitlements.ts` — plans, quotas, the `402` body.
- `docs/plan/batchV2/README.md` — the plan, prices and the queue.

## Stack

| Part | Choice | Rule |
| --- | --- | --- |
| Framework | React 19 + TypeScript | one package, `packages/web` |
| Styling | Tailwind CSS, tokens below only | no second CSS system, no inline hex |
| Build | Vite | static output, no server rendering |
| Diagram | `mermaid` (already a dependency) | render from the `diagram` string, never re-generate |
| Data | `fetch` + the zod schemas in `contract.ts` | the schema is the parser; no hand-written duplicate types |
| i18n | strings from `GET /api/i18n` plus local EN/TR catalog | no other library |
| Tests | Vitest + Testing Library, Playwright for the flow | a test drives the real screen |

The repository rule holds: no new library unless it is required, and nothing over 15 MB. React,
Tailwind and Vite are the only additions and they arrive with P0.10, not with this batch.

## Design tokens

Tokens are CSS custom properties on `:root`, overridden under
`[data-theme="dark"]` and `prefers-color-scheme: dark`. The documentation site already uses the
same values, so the app and the docs cannot drift in tone.

### Colour — light

| Token | Value | Use | Contrast |
| --- | --- | --- | --- |
| `--bg` | `#ffffff` | page | — |
| `--surface` | `#f7f8fa` | panels, table heads, inputs | — |
| `--surface-2` | `#eef1f4` | hover, selected row | — |
| `--border` | `#e4e8ec` | dividers, input outlines | 1.3:1 (non-text, allowed) |
| `--fg` | `#1c2024` | body text | 15.6:1 on `--bg` |
| `--muted` | `#5d6770` | secondary text, labels | 5.9:1 on `--bg`, 5.5:1 on `--surface` |
| `--accent` | `#2a6fdb` | primary action, links, focus ring | 5.0:1 with white text on it |
| `--accent-fg` | `#ffffff` | text on `--accent` | 5.0:1 |
| `--danger` | `#b3261e` | errors, destructive action | 5.9:1 on `--bg` |
| `--warning` | `#7a4b00` | quota near the limit | 7.0:1 on `--bg` |
| `--success` | `#1b6e3c` | validation ok | 5.9:1 on `--bg` |

### Colour — dark

| Token | Value | Use | Contrast |
| --- | --- | --- | --- |
| `--bg` | `#14171a` | page | — |
| `--surface` | `#1a1e22` | panels, table heads, inputs | — |
| `--surface-2` | `#22282d` | hover, selected row | — |
| `--border` | `#2a2f34` | dividers, input outlines | 1.4:1 (non-text) |
| `--fg` | `#e6e9ec` | body text | 13.6:1 on `--bg` |
| `--muted` | `#9aa4ae` | secondary text, labels | 7.1:1 on `--bg`, 6.4:1 on `--surface` |
| `--accent` | `#79aaff` | primary action, links | 8.5:1 on `--bg`; pair with `--accent-fg` |
| `--accent-fg` | `#0b1220` | text on `--accent` | 8.5:1 |
| `--danger` | `#ffb4ab` | errors | 9.9:1 on `--bg` |
| `--warning` | `#ffd08a` | quota near the limit | 11.8:1 on `--bg` |
| `--success` | `#7bd88f` | validation ok | 9.6:1 on `--bg` |

Status is never carried by colour alone: every badge also has an icon and a word.

## Type scale

System stack: `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`.
Mono: `ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace`, for keys, hashes and file paths.

| Token | Size / line height | Weight | Use |
| --- | --- | --- | --- |
| `text-xs` | 12 / 16 px | 500 | badges, table meta, timestamps |
| `text-sm` | 14 / 20 px | 400–600 | labels, table cells, buttons |
| `text-base` | 16 / 26 px | 400 | body copy, inputs |
| `text-lg` | 18 / 28 px | 600 | card titles |
| `text-xl` | 20 / 28 px | 650 | section titles |
| `text-2xl` | 24 / 32 px | 650 | page title |
| `text-3xl` | 30 / 36 px | 700 | dashboard total (quota) |
| `text-4xl` | 36 / 40 px | 700 | landing hero |

`letter-spacing: -0.015em` on 24 px and above, `0` below. No text under 12 px. Numbers in tables
use `font-variant-numeric: tabular-nums`.

## Spacing, radius, elevation

Spacing is a 4 px scale: `1` 4, `2` 8, `3` 12, `4` 16, `6` 24, `8` 32, `12` 48, `16` 64 px.

- Page gutter: 16 px under 640, 24 px to 1024, 32 px above.
- Section gap: 32 px; card padding: 16 px (24 px from `md`).
- Max content width: 1120 px; form column: 720 px; prose: 78 characters.

Radius: `sm` 6 px (inputs, badges), `md` 10 px (cards, buttons), `lg` 16 px (dialogs, diagram
frame), `full` for pills and avatars.

Elevation: `shadow-sm` `0 1px 2px rgb(0 0 0 / 0.06)`, `shadow-md` `0 8px 24px rgb(0 0 0 / 0.12)`
(dialog, menu). No shadow on the page background.

## Motion

| Token | Duration | Easing | Use |
| --- | --- | --- | --- |
| `motion-micro` | 120 ms | `cubic-bezier(0.2, 0, 0, 1)` | hover, focus, button press |
| `motion-panel` | 180 ms | `cubic-bezier(0.2, 0, 0, 1)` | dialog, drawer, tab underline |
| `motion-page` | 240 ms | `cubic-bezier(0.2, 0, 0, 1)` | route change, skeleton to content |

Motion carries state, never decoration: no automatic carousel, no bouncing icons, no parallax. A
progress stream (reverse jobs) animates the step list, not a spinner alone. Under
`prefers-reduced-motion: reduce`, every duration becomes `0.01ms`, transforms are dropped and the
skeleton keeps its static shape. A live region announces state changes; motion is never the only
signal.

## Layout and breakpoints

| Name | Width | Layout |
| --- | --- | --- |
| base | 0–639 px | one column; nav in a sheet; tables scroll horizontally; diagram pans |
| `sm` | 640–767 px | one column, wider gutter; form fields can pair |
| `md` | 768–1023 px | sidebar rail (icons + labels), content 1 column |
| `lg` | 1024–1279 px | sidebar 240 px, content + right panel (quota) side by side |
| `xl` | 1280 px and up | same as `lg`, content capped at 1120 px and centred |

Shell: top bar 56 px (sticky), sidebar 240 px from `lg`, right quota panel 320 px from `lg`. The
top bar holds the product name, the language switch (EN/TR), the theme switch, and the plan badge.
Touch targets are at least 44 × 44 px.

## Components

One inventory, each with its states. A screen is assembled from these; a new one is a change to
this list first.

| Component | States | Notes |
| --- | --- | --- |
| `Button` | primary, secondary, ghost, danger; sm/md; loading; disabled | one primary per view |
| `Field` | empty, filled, error, disabled; hint | `<label for>` always present |
| `Select` | same as `Field` | native select under the styled shell |
| `Textarea` | counter `n/…` | idea field, 4 rows, grows to 12 |
| `Card` | default, interactive, error | token: `--surface` + `--border` |
| `Tabs` | active, inactive, disabled | arrow-key navigation |
| `Table` | header, row hover, empty, loading | scrolls, never truncates a hash |
| `Badge` | plan, validation ok/failed, job state | icon + word, never colour only |
| `QuotaMeter` | ok, warning (≥ 80 %), exhausted | `role="progressbar"` with `aria-valuenow` |
| `Dialog` | open, busy, error | focus trap, `Esc`, returns focus |
| `Toast` | success, error, info | `aria-live="polite"`, 6 s, dismissible |
| `Banner` | info, warning, danger | for `402`, trial over, reverse disabled |
| `CodeBlock` | default, copied | copy button, monospace, `overflow-x: auto` |
| `MermaidDiagram` | loading, rendered, failed | `role="img"` + text alternative; failure shows the source |
| `FileTree` | expanded, selected | the `files` record keys of a preview |
| `StepList` | pending, active, done, failed | drives the reverse SSE stream |
| `KeyRow` | hidden, revealed once, revoked | token shown once, copy is the only action |
| `EmptyState` | with and without an action | the first screen is never empty |
| `Skeleton` | text, block, table | static under reduced motion |

## Screens

Seven screens. Each table lists the real calls; the fields are the ones `contract.ts` requires.

### 1. Generate form — `/generate`

Idea first. Demo mode is on by default, so the form works without a key.

| Action | Call | Body fields the server reads | Answer |
| --- | --- | --- | --- |
| Preview | `POST /api/preview` | `idea` **or** `state`, `demo`, `apiKey`, `baseUrl`, `model`, `packageManager`, `testRunner`, `locale`, `sandbox`, `webSearch`, `searchProvider` | `200` `previewResponseSchema` |
| Build the package | `POST /api/generate` | same body, plus `projectId?`, `revisionId?` | `200` `application/zip` |
| Languages | `GET /api/i18n?locale=tr` | — | `200` `{locale, defaultLocale, locales, messages}` |

- The form calls `/api/preview` on submit, then shows screen 2. "Download" calls `/api/generate`
  and saves the blob with the filename from `Content-Disposition` (`agent-package.zip`).
- Request bodies are capped at 256 KB (`413 payload_too_large`) and writes are capped at 120 per
  minute per IP (`429 rate_limited` with `Retry-After` in seconds). The button shows a countdown
  from that header, not a guessed timer.
- BYOK fields (`apiKey`, `baseUrl`, `model`) are `type="password"` for the key and live only in
  component state: never `localStorage`, never a cookie, never a log.
- `402` answers switch the screen to the quota panel with `checkoutUrl` from the body.
- `stateWarnings` (preview) and `X-State-Warnings` (generate) render as a `Banner` — a migrated
  state is not an error.

### 2. Architecture preview — `/generate/:projectId`

Read-only result of a preview or of a stored revision.

| Block | Data | Source |
| --- | --- | --- |
| Diagram | `diagram` (Mermaid source) | `previewResponseSchema` |
| Summary | `summary.nodes`, `.edges`, `.entities`, `.decisions`, `.tasks`, `.waves`, `.tokenizer` | same |
| Files | `files` — a record of path → content | same |
| Tasks | `tasks[]`: `id`, `title`, `dependsOn`, `wave`, `files`, `tokens`, `entities` | same |
| Metrics | `metrics[]`: `name`, `value`, `target`, `pass` | same |
| Validation | `validation.ok`, `.passRate`, `.unresolvedRefs`, `.deterministicCoverage`, `.checksRun`, `.issues[]` | same |

- Group tasks by `wave` (the string group id, for example `wave-0`); never sort by `tokens`.
- A failed validation is a warning state, not a blocking error: the ZIP can still be generated
  and the server reports `X-Validation: failed`.
- The diagram is rendered, not edited. A Mermaid parse failure shows the source in a `CodeBlock`
  and keeps the rest of the screen working.
- Optional sandbox: `POST /api/sandbox` with the same package body returns `driver`, `isolation`,
  `exitCode`, `stdout`, `stderr`, `durationMs`, `timedOut`, `command`, `workspace`, `resolved`,
  `requested`, `fallback`, `files`, `validation`.

### 3. Reverse and clone result — `/reverse`

One repository path in, an `ArchState` plus findings out. The clone writes onto an existing
project as a new revision.

| Action | Call | Body | Answer |
| --- | --- | --- | --- |
| Scan, wait | `POST /api/reverse` | `path`, `useRea?`, `cache?` | `200` `reverseResponseSchema` |
| Scan, stream | `POST /api/reverse/jobs` | same | `202 {jobId, status, events}` |
| Progress | `GET /api/reverse/jobs/{id}/events` | — | `text/event-stream` events `scan → rea → merge → validate → done \| error` |
| Status | `GET /api/reverse/jobs/{id}` | — | `{jobId, state, createdAt, events[]}` |
| Recent jobs | `GET /api/reverse/jobs` | — | `{jobs: [{id, state, createdAt, events}]}` |
| Save as revision | `POST /api/projects/{id}/revisions` | `state`, `message?`, `source?` | `201 {revision}` |

- `reverseResponseSchema`: `summary`, `root`, `state`, `findings[]` (`kind`, `source`, `detail`),
  `warnings[]`, `scannedFiles`, `cacheHit`, and optional `rea` (`engine`, `detection`,
  `scannedArtifacts`, `warnings`, `findings[]`).
- Each SSE event has `seq`, `type`, `at` and an optional `message`/`payload`. The `done` payload is
  the full `/api/reverse` body. `StepList` drives the four steps and stops on `error`.
- `cacheHit: true` renders a badge ("from cache") so a fast answer is explained.
- Errors: `400 invalid_path` (empty path), `400 path_not_allowed` (outside `REVERSE_ROOTS`),
  `403 reverse_disabled` (network bind with no roots — the button is disabled with this reason),
  `429 reverse_busy` (queue full), `504 reverse_timeout`, `429 rate_limited`.

### 4. Quota and plan panel — `/account/plan`

The numbers come from the server on every load. The UI never hardcodes a limit or a price.

| Call | Answer |
| --- | --- |
| `GET /api/me` | `{user: {id, plan}, trial: {endsAt, active}, quotas: {generate, chat, reverse, sandbox}}` |
| `GET /api/version` | `{name, version, tokenizer, locales[]}` for the footer |

- `QuotaMeter` per action: used is not in `/api/me`, so the panel shows the allowance plus the
  last `402` body's `used` if one happened in this session. Do not invent a "remaining" number.
- On `402 payment_required` the body carries `code`, `reason` (`quota_exhausted` or
  `plan_required`), `plan`, `action`, `limit`, `used`, `resetsAt`, `upgrade`, and `checkoutUrl` +
  `upgradeUrl` when checkout is configured. The banner shows `resetsAt` as a local date and the
  upgrade button uses `checkoutUrl` only when it is present.
- `sandbox: 0` means the action is not on the plan. That is `plan_required`, not
  `quota_exhausted` — a different message and no reset date.
- Plan allowances are `DEFAULT_QUOTAS`, and `GET /api/me` returns them unchanged. The same five
  rows are in `docs/reference/quotas.md`; a test keeps the code and both tables equal, so the
  interface and the API cannot disagree.

| Plan | generate | chat | reverse | sandbox |
| --- | --- | --- | --- | --- |
| `free` | 50 | 25 | 5 | 5 |
| `pro` | 2,000 | 1,000 | 200 | 200 |
| `team` | 15,000 | 8,000 | 1,500 | 1,500 |
| `startup` | 70,000 | 35,000 | 7,000 | 7,000 |
| `business` | 150,000 | 75,000 | 15,000 | 15,000 |
- Prices shown next to plans come from the same decisions table; a change lands in code first
  (G5).

### 5. Trial state — `/account/trial`

| Call | Body | Answer |
| --- | --- | --- |
| `POST /api/trial` | `email?`, `deviceId?` | `201 {plan: "pro", trial: {endsAt, active, days: 14}}` |
| `GET /api/me` | — | `trial.endsAt`, `trial.active` |

- `active` is computed by the server from `endsAt` on every read, so the client shows the response,
  never a local countdown that can disagree.
- `409 device_used` means this device used its trial; `409 trial_unavailable` covers an email, an
  account or a trial that is already used; `404 not_found` is an unknown account; `400
  invalid_device` is a device id over the maximum length.
- An expired trial reads as plan `free` through `/api/me`; the panel says so and does not offer a
  second trial.

### 6. Settings and API key — `/account/settings`

| Call | Body | Answer |
| --- | --- | --- |
| `GET /api/keys` | — | `200 {keys: [{id, name, prefix, createdAt, lastUsedAt, revokedAt}]}` |
| `POST /api/keys` | `name` | `201 {token, key}` |
| `DELETE /api/keys/{id}` | — | `200 {revoked: true}`; `404 not_found` |

- `token` (`arch_live_…`) appears in exactly one response and is never listed again. Show it once
  in a `Dialog` with a copy button and a warning that it cannot be recovered.
- `prefix` is the only part stored in the clear; list rows show `prefix` + `…`, never the token.
- `revokedAt` non-null renders the row as revoked and hides the delete button.
- `405 method_not_allowed` for anything else on `/api/keys`. These routes are not in the
  `ENDPOINTS` list in `contract.ts` yet, so contract coverage for them lands with P0.8.

### 7. History — `/projects`

| Call | Body | Answer |
| --- | --- | --- |
| `GET /api/projects` | — | `{projects: [{id, name, createdAt, revisionCount}], mode: "file" \| "memory" \| "postgres"}` |
| `POST /api/projects` | `name` (1–80 chars) | `201 {project}` |
| `GET /api/projects/{id}` | — | `{project, revisions[], packages}` |
| `GET /api/projects/{id}/revisions` | — | same shape, newest first |
| `POST /api/projects/{id}/revisions` | `state`, `message?`, `source?` | `201 {revision, stateWarnings?}` |
| `POST /api/projects/{id}/restore/{revisionId}` | — | `201 {revision, restoredFrom}` |

- `mode: "memory"` means the server has no database; show a banner that history is not durable
  and read-only actions stay available.
- A revision keeps only `id`, `projectId`, `message`, `source`, `createdAt` in the list; the full
  `state` comes from the revision detail and from a restore.
- `400 invalid_name` for an empty or over-long name; `404 not_found` for an unknown project or
  revision; `413` and `429` as everywhere else.

## Handshakes

### Authentication

One header, two token shapes:

```
Authorization: Bearer arch_live_xxxxxxxx      # personal API key
Authorization: Bearer <oauth-access-token>    # OAuth 2.1 token
```

- Local mode (`OAUTH_ISSUER_URL` unset) has no sign-in: every request is the local user on plan
  `pro` and the header may be omitted. The UI must not show a sign-in form in this mode.
- Remote mode answers `401` with `{"error": "Unauthorized", "code": "unauthorized"}` and a
  `WWW-Authenticate: Bearer resource_metadata="…/.well-known/oauth-protected-resource"` header.
  The client redirects to the authorization endpoint from that metadata.
- Protected paths are `/mcp`, `POST /api/preview`, `/api/generate`, `/api/chat`, `/api/sandbox`,
  `/api/reverse*`, `/api/projects*`, `/api/keys`, `GET /api/me` and `POST /api/trial`. `GET /`,
  `/api/health`, `/api/version`, `/api/i18n`, `/api/sandboxes` and `/api/rea` are public.
- Accounts and sessions shipped in G2. `POST /api/auth/register`, `POST /api/auth/login` and
  `POST /api/auth/logout` set or clear an `HttpOnly`, `SameSite=Lax` session cookie, and
  `GET /api/me` returns the `csrfToken` the browser echoes in `X-CSRF-Token` on every write. A
  bearer key needs no CSRF token, and the app still stores no credential except that key.

### Quota

**There are no quota response headers.** A client must not look for `X-Quota-*` or
`RateLimit-*`: nothing sets them. The two real sources are:

1. `GET /api/me` → `quotas` (the plan's allowance per action) and `trial`.
2. The `402` body:

```json
{
  "error": "The monthly allowance of 50 calls is used up.",
  "code": "payment_required",
  "reason": "quota_exhausted",
  "plan": "free",
  "action": "generate",
  "limit": 50,
  "used": 50,
  "resetsAt": "2027-01-01T00:00:00.000Z",
  "upgrade": "pro",
  "checkoutUrl": "https://…",
  "upgradeUrl": "https://…"
}
```

`code` is always `payment_required`; `reason` is `quota_exhausted` or `plan_required`. The payment
path is off by default: `BILLING_ENABLED` must be `true` before the Polar webhook and
`POST /api/billing/checkout` serve a request. When `POLAR_CHECKOUT_URL` is unset, the
`checkoutUrl`/`upgradeUrl` fields are absent, `/api/billing/checkout` answers `503
checkout_unavailable`, and the button becomes "contact support", not a dead link.

### Response headers that are real

`POST /api/generate` (ZIP; there is no JSON body):

| Header | Value |
| --- | --- |
| `Content-Type` | `application/zip` |
| `Content-Length` | measured bytes |
| `Content-Disposition` | `attachment; filename="agent-package.zip"` |
| `X-Metrics-Passed` | `passed/total` |
| `X-Package-SHA256` | the archive hash |
| `X-Task-Count` | number of `tasks/` files |
| `X-Validation` | `ok` or `failed` |
| `X-Entities` | entity count |
| `X-State-Warnings` | migration warning count |
| `X-Tokenizer` | tokenizer id |
| `X-Locale` | the locale used |

Every JSON answer also carries `Cache-Control: no-store`, and every response carries
`X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` and `X-Frame-Options: DENY`.

`429` carries `Retry-After` in seconds (`rate_limited` and `reverse_busy`).

### Error codes

The code is the stable key; the `error` string is translated and may change per locale.

| HTTP | `code` | When |
| --- | --- | --- |
| 400 | `invalid_idea` | the idea is missing or empty |
| 400 | `invalid_state` | the `ArchState` failed the schema |
| 400 | `invalid_name` | project name empty or over 80 characters |
| 400 | `empty_message` | a chat command with no text |
| 400 | `invalid_json` | the body is not JSON |
| 400 | `invalid_path` | a reverse path is empty |
| 400 | `path_not_allowed` | the reverse path is outside `REVERSE_ROOTS` |
| 400 | `invalid_sandbox` | unknown sandbox driver |
| 400 | `sandbox_unavailable` | the driver is not installed and no fallback ran |
| 400 | `sandbox_failed` | the verification command failed |
| 400 | `invalid_package_manager` | not `pnpm`, `npm`, `yarn` or `bun` |
| 400 | `invalid_test_runner` | not `vitest`, `jest` or `node` |
| 400 | `unsupported_runtime` | an unsupported value reached the runtime |
| 400 | `invalid_device` | the trial device id is too long |
| 401 | `unauthorized` | no or bad bearer token in remote mode |
| 402 | `payment_required` | quota exhausted or plan too low |
| 403 | `reverse_disabled` | network bind with no reverse roots |
| 404 | `not_found` | unknown project, revision or key |
| 405 | `method_not_allowed` | wrong method on `/api/keys` |
| 409 | `device_used` | this device already used its trial |
| 409 | `trial_unavailable` | the account or email already used its trial |
| 413 | `payload_too_large` | body over 256 KB |
| 429 | `rate_limited` | per-IP write budget spent |
| 429 | `reverse_busy` | the reverse queue timed out |
| 500 | `internal_error` | unhandled failure |
| 502 | `llm_failed` | the model provider failed |
| 503 | `billing_disabled` | the payment path is closed (`BILLING_ENABLED` is not `true`) |
| 503 | `checkout_unavailable` | billing is on but `POLAR_CHECKOUT_URL` is unset |
| 504 | `reverse_timeout` | a reverse job exceeded its budget |

`ERROR_CODES` in `contract.ts` is the canonical list for the codes it holds; the auth, trial and
key codes above exist in `server.ts` and enter the contract with P0.8.

## EN and TR strings

The interface ships English and Turkish in P0.10. The API is already eight-locale; the app asks for
`Accept-Language: en` or `tr` and sends `locale` in each body. Text stays out of components: one
catalog per language, both from the same keys, no key missing in TR.

| Key | EN | TR |
| --- | --- | --- |
| `generate.title` | Generate a package | Paket üret |
| `generate.idea` | Describe the system | Sistemi anlat |
| `generate.demo` | Demo mode (no key) | Demo modu (anahtarsız) |
| `generate.preview` | Preview | Önizle | 
| `generate.download` | Download ZIP | ZIP indir |
| `generate.apiKey` | API key (BYOK) | API anahtarı (kendi anahtarın) |
| `preview.diagram` | Architecture | Mimari |
| `preview.tasks` | Tasks | Görevler |
| `preview.validation.ok` | Validation passed | Doğrulama geçti |
| `preview.validation.failed` | Validation failed | Doğrulama başarısız |
| `reverse.title` | Reverse engineer a repository | Depoyu tersine mühendislikle çöz |
| `reverse.path` | Repository path | Depo yolu |
| `reverse.cached` | From cache | Önbellekten |
| `reverse.save` | Save as revision | Revizyon olarak kaydet |
| `quota.title` | Quota and plan | Kota ve plan |
| `quota.used` | Used this month | Bu ay kullanılan |
| `quota.resets` | Resets on {date} | {date} tarihinde sıfırlanır |
| `quota.upgrade` | Upgrade | Planı yükselt |
| `quota.exhausted` | Monthly allowance used up | Aylık hak doldu |
| `quota.planRequired` | This tool needs a paid plan | Bu araç ücretli plan gerektirir |
| `trial.title` | Free trial | Ücretsiz deneme |
| `trial.active` | {days} days left | {days} gün kaldı |
| `trial.over` | Trial ended | Deneme bitti |
| `trial.used` | This account already used its trial | Bu hesap denemeyi zaten kullandı |
| `keys.title` | API keys | API anahtarları |
| `keys.create` | Create key | Anahtar oluştur |
| `keys.revealOnce` | Copy this key now. It is not shown again. | Bu anahtarı şimdi kopyala. Bir daha gösterilmez. |
| `keys.revoke` | Revoke | İptal et |
| `keys.revoked` | Revoked | İptal edildi |
| `history.title` | History | Geçmiş |
| `history.empty` | No projects yet | Henüz proje yok |
| `history.memory` | History is not saved on this server | Bu sunucuda geçmiş kalıcı değil |
| `common.retry` | Try again | Yeniden dene |
| `common.cancel` | Cancel | Vazgeç |
| `common.copy` | Copy | Kopyala |
| `common.copied` | Copied | Kopyalandı |

Rules: sentence case, no exclamation marks, an action keeps the same word in the button and in the
toast. Turkish uses a real `İ/ı`; numbers and dates go through `Intl` with the active locale, and
the boring plural rule of Turkish (`{n} gün`) is preferred to a plural library. `{name}`
placeholders are never concatenated around a translated fragment.

## Accessibility — WCAG 2.2 AA

- Contrast: every text token meets 4.5:1 and every focus ring and control outline meets 3:1, in
  both themes (numbers in the token tables above). Contrast is checked by a test, not by eye.
- Focus: a visible 2 px `--accent` ring with 2 px offset on every interactive element; the order
  follows the DOM; `Esc` closes dialogs; focus returns to the trigger.
- Keyboard: every action is reachable without a pointer, including diagram pan/zoom, tabs and the
  file tree. No drag-only interaction.
- Semantics: one `h1` per page, real `table` for tables, `label` bound to input, `aria-live` for
  quota changes and job steps, `role="progressbar"` for meters, `aria-current="page"` in nav.
- Motion and flashing: no flashing content; all motion is disabled under `prefers-reduced-motion`.
- Text: 200 % zoom without loss, 320 px width without horizontal scroll; the diagram scrolls
  inside its own frame.
- Status: icon plus word, never colour only. Errors say what happened and what to do next, and
  are tied to the field with `aria-describedby`.
- Language: `<html lang="en">` or `tr` per active locale; the language switch updates it.
- The Mermaid diagram has a text alternative built from `state.nodes` and `state.edges`.

## Motion summary

Page enter: 240 ms fade + 4 px rise, once. Panel and dialog: 180 ms scale from 0.98 with fade.
Buttons and rows: 120 ms colour only. Job steps: the active step pulses at 1.2 s while running, and
the pulse stops on `done` or `error`. Skeletons are static blocks under reduced motion. Nothing
moves on scroll.

## Done for P0.10

The web batch is done when: the seven screens exist; every request in this document is made with
the stated method, body and parser; every error code above has a rendered message in EN and TR;
both themes pass the contrast test; the keyboard path to a generated package works without a
pointer; and the Playwright flow reaches a real generated result.
