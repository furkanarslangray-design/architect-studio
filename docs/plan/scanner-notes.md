# Scanner notes

One line per finding that was looked at, with the decision. Nothing is dismissed in the GitHub UI;
a false positive is written here instead, and a real finding is fixed in code.

## 2026-12-11 — routine pass after G2 (`1aa351a`)

Sources read with `gh api`:

- Open pull requests: 0. Open issues: 0. Nothing to merge or close.
- CodeQL: 2 open alerts, both from the G2 commit (rule severity: high).
- Semgrep: 0 stored findings. The workflow runs the OSS CLI in tokenless mode with `--error` and no
  upload (`.github/workflows/semgrep.yml`), so it fails a pull request instead of keeping a list.

### CodeQL alert 32 — `js/user-controlled-bypass`, `packages/app/src/auth.ts`

Real, fixed. The bearer handler chose between the API-key verifier and the OAuth verifier with
`token.startsWith("arch_live_")`, so a request header decided which authentication check ran. Both
checks did verify the token, so it was not an exploitable bypass, but the shape is the one the rule
exists for and there is no reason to keep it. The handler now calls `apiKeys.verify` first and
branches on its result; an `arch_live_` key that does not verify falls through to the OAuth check and
is refused like any other unknown token. No path is chosen by the token text.

### CodeQL alert 31 — `js/remote-property-injection`, `packages/app/src/sessions.ts`

Real, fixed. `parseCookies` wrote `cookies[name]` with a name taken from the `Cookie` header, so a
`__proto__` name was a write into the prototype chain. The parser now returns a `Map`, which has no
property names to pollute, and both callers use `.get()` / `.has()`.

Tests: `packages/app/tests/accounts.test.ts` (session, CSRF and isolation flows) and
`packages/app/tests/server-auth.test.ts` cover both paths and stay green.
