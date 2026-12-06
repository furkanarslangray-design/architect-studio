# Status

Where the project stands, for the next maintainer.

| Document | What it is |
|---|---|
| [`project-summary.md`](project-summary.md) | developer handover: what the project does, what each release added, verified results and deliberate limits |
| [`known-issues.md`](known-issues.md) | the open/closed ledger: what was fixed in the last hardening round, what stays open on purpose |

Current version is in [`package.json`](../../package.json) and the
[`CHANGELOG.md`](../../CHANGELOG.md); the test counts quoted in the handover are
from the run recorded there — re-run `pnpm test` before trusting a number that
matters.

Sections of the handover that describe older behaviour (the removed web UI,
pre-2.4 persistence) are kept for history. The current data path is in
[`../architecture.md`](../architecture.md) and
[`../operations/deployment.md`](../operations/deployment.md).
