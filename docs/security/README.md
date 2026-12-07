# Security

Four pages, one rule: an input that arrives from outside the process is
untrusted and is bounded before it is used.

| Page | Covers |
|---|---|
| [`threat-model.md`](threat-model.md) | assets, trust boundaries and the mitigations that exist today |
| [`secrets.md`](secrets.md) | which secrets exist, where they live and what must never be logged |
| [`privacy.md`](privacy.md) | the trial device check: what is hashed, what is never stored |
| [`release-builds.md`](release-builds.md) | what the published image contains and what minification is worth |

The repository-level policy — supported versions, how to report a vulnerability
and what is in scope — is [`../../SECURITY.md`](../../SECURITY.md).

Related reading:

- [README → Security posture](../../README.md#security-posture) for the
  dependency pins and the sandbox `spawn` rules.
- [README → Configuration](../../README.md#configuration) for the `REVERSE_ROOTS`,
  queue and timeout settings the reverse boundary depends on.
- [`mcp.md`](../reference/mcp.md) for input schemas, path confinement and the
  masked-error behaviour of the MCP tools.
- [`../operations/deployment.md`](../operations/deployment.md) for the
  production boot guard and the container image.
- [`release-builds.md`](release-builds.md) for why the shipped bundle is minified
  and why that is not a security boundary.
