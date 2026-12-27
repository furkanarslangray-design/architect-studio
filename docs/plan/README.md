# Plan and progress

Everything about the delivery plan and how far it got. Start with
[`batches.md`](batches.md) if you only read one file.

| Document | What it is |
|---|---|
| [`batchV2/README.md`](batchV2/README.md) | the v2 queue: launch phase P0.1-P0.10 (plus the gap phase 0.5), then phase 1, then commercial readiness |
| [`batches.md`](batches.md) | the batch queue: what is done, what is next, and what to add before launch |
| [`progress.md`](progress.md) | dated log of what shipped, with commits |
| [`roadmap.md`](roadmap.md) | the short public roadmap: direction, not commitments |
| [`release-checklist.md`](release-checklist.md) | the 26-task commercial checklist with ready-to-paste prompts, risk order and open gaps |
| [`architecture-plan.md`](architecture-plan.md) | the earlier implementation plan: ten hardening steps with the definition of done for each |
| [`multi-tenant-mission.md`](multi-tenant-mission.md) | the execution playbook for the multi-tenant remote MCP release (Tasks 1–8): rules, pinned versions, per-task done criteria |
| [`project-summary.md`](project-summary.md) | developer handover: what the project does, what each release added, verified results and deliberate limits |
| [`known-issues.md`](known-issues.md) | the open/closed ledger: what was fixed in the last hardening round, what stays open on purpose |
| [`audit-deferred.md`](audit-deferred.md) | work deferred from the 2026-12-27 audit, with the reason and a trigger for each item |

## Historical records

Frozen plans, kept for the record. The status says whether the work in them shipped.

| Date | Document | Status |
|---|---|---|
| 2026-12-06 | [`2026-12-06-gece-batch-plani.md`](2026-12-06-gece-batch-plani.md) — the one-night batch queue (Batch -1 to 6.5), run in one session each | tamamlandı — tarihsel kayıt |

The forward-looking documents are kept as written and do not describe the shipped
behaviour; the code and the [reference](../reference/README.md) do. The current
version is in [`package.json`](../../package.json), the shipped history is in
[`CHANGELOG.md`](../../CHANGELOG.md), and the current data path is in
[`../architecture.md`](../architecture.md) and
[`../operations/deployment.md`](../operations/deployment.md).
