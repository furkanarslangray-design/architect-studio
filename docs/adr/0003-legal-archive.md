# ADR 0003: Archive the legal texts for now

## Context

The terms of service, privacy notice, pre-contract information, withdrawal
form, explicit consent, DPA, sub-processor list and third-party licence pages
were drafted before the product settled. They contained placeholders and some
claims the code no longer matched (for example the credit balance). Publishing
an inconsistent legal text is worse than publishing none.

## Decision

- Move the legal texts under `archive/legal/`; they are not published as the
  active legal set.
- Keep each pair in Turkish and English, with the archive README listing files,
  sources, licence, links and the single `⟨DOLDUR⟩` table.
- Treat inconsistencies in archived texts as informational in the consistency
  check instead of hard failures.
- Rewrite the legal set only when the product settles; do not invent legal
  promises or change plan names/prices on the side.

## Consequences

- The repository stays honest about what is legally in force.
- The archive is still checked for structure, pairs and placeholders.
- `archive/legal/README.md` is the entry point; the docs site and README link
  to it and state that it is archived.

## Status

Accepted.
