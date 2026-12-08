# Threat model (draft)

Scope: the CLI, the HTTP API, the MCP server (stdio and Streamable HTTP), the
sandbox drivers and the hosted data path. This is a working draft, not a
certification: it records what is defended, what is accepted and what is still
open.

## Assets

| Asset | Why it matters |
|---|---|
| BYOK provider keys | billing and abuse; they must never be written or logged |
| User identity and sessions | OAuth tokens and `arch_live_*` API keys act as the user |
| Tenant data | projects, revisions, usage and plan rows must not cross accounts |
| Polar credentials and webhook secret | forge a plan or meter fake usage |
| Object-store credentials | read or overwrite generated packages |
| Host filesystem | reverse engineering reads paths chosen by a caller |
| Host processes | sandbox commands execute generated content |

## Trust boundaries

```mermaid
flowchart LR
    U["Untrusted input<br/>idea · ArchState · repo · LLM output · search results"] --> B1["HTTP body limits<br/>256 KB · zod schemas"]
    U --> B2["Path confinement<br/>REVERSE_ROOTS · realpath"]
    U --> B3["MCP input schemas<br/>limits · masked errors"]
    B1 --> P["Server / tools"]
    B2 --> P
    B3 --> P
    P --> B4["Sandbox<br/>temp cwd · safe env · argv only"]
    P --> B5["Tenant facade<br/>forUser(userId)"]
    P --> B6["Secret boundary<br/>env only · never logged"]
```

## Threats and mitigations

| Threat | Mitigation today | Residual risk |
|---|---|---|
| Reading arbitrary host files through `/api/reverse` | `REVERSE_ROOTS` allowlist, `path.resolve` + `realpath`, `..`/absolute/`~` resolved before the check, **symlinks refused** rather than followed, wide bind with empty roots → `403 reverse_disabled` | An allowlisted directory is fully readable |
| Shell injection in a sandbox run | `spawn(file, args, { shell: false })`, string-validated args, no API keys in the child env | The command itself is chosen by the operator |
| Host escape through the sandbox | `temp-dir`, `bwrap`, `podman`, `docker`, `firejail`, `systemd-run` are available | Remote mode still allows non-container drivers until the Task 8 work lands |
| Untrusted LLM or search output steering the generator | Results are capped context blocks, never executed; validators reject structural issues | Prompt injection can still bias architecture choices |
| One tenant reading another's data | `TenantedStore.forUser` filters every query; Postgres rows carry `user_id` | A new route that bypasses the facade would not be caught at runtime |
| Token or key theft | SHA-256 hashes only for API keys and OAuth tokens; timing-safe compare; revoked keys rejected | A leaked plaintext key is valid until revoked |
| Metering abuse or replay | Local `usage_events` is the quota source; `idempotencyKey = userId:requestId`; webhook `billing_events` dedupe | In-process meter buffer can lose events on a crash |
| Silent in-memory fallback in production | `assertProductionConfig` + store-level guards | Deliberate `ARCHITECT_ALLOW_EPHEMERAL_STATE=1` re-opens it |
| Oversized payloads or runaway work | 256 KB body cap, per-IP rate limit, reverse queue and timeouts, per-tool MCP timeout, strict zod schemas with byte/file/path caps, a process-wide limit on expensive MCP tools, partial ZIPs removed when a write fails | No global request budget yet |
| Trial farming | `users.trial_ends_at` is written once, under `WHERE trial_ends_at IS NULL` (concurrent claims lose), plus an email check; downgrade happens on read | A new email address buys another trial |
| Quota race (two requests spending one slot) | `authorize` serializes its read-count-reserve window per `userId:action`; the ledger row is the source of truth after a restart | Reservations are per process, so two processes can briefly over-admit |
| Quota decision leaking another tenant's data | The gate reads only the caller's `usage_events`; refusals carry plan/action/limit/used/reset/upgrade and no identifiers | — |

## Open items

- Remote-mode sandbox isolation (container-only, `--network none`) is planned,
  not shipped.
- API-key management endpoints exist; key scoping (read-only vs. write) does not.
- No audit trail of who ran which tool; usage rows are for quota, not forensics.
- Web search and LLM providers are third parties; their data handling is outside
  this repository's control.

When a mitigation above changes, update this page and
[`../../SECURITY.md`](../../SECURITY.md) in the same change.
