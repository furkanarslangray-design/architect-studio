# Legal Text Archive — Architect Studio

**Version 1.0 · Effective date: ⟨DOLDUR: effective date⟩**

This folder explains how earlier legal texts are kept. The aim: show a customer the version
that customer accepted. When a text changes, the old version is not deleted.

## 1. Naming

| Part | Rule |
|---|---|
| Folder | `legal/archive/<YYYY-MM-DD>/` — the date the version took effect |
| File name | the name of the source file, unchanged (`terms-of-service.en.md`, `privacy-notice.en.md`, …) |
| Content | the old text copied without a change; its version number and effective date stay |

Example:

```text
legal/archive/2026-12-14/terms-of-service.en.md
legal/archive/2026-12-14/privacy-notice.tr.md
```

## 2. Archiving a version

1. Prepare the new text: raise the version number, write the effective date, update the "last
   updated" line.
2. Copy the old text, without a change, to `legal/archive/<old effective date>/` **before** the
   new text takes effect.
3. Add a row to the table below: file, version, effective date, archive path, reason.
4. Send it in one commit, and name the old and the new version in the commit message.

## 3. Register

| File | Version | Effective date | Archive path | Note |
|---|---|---|---|---|
| — | — | — | — | No version archived yet; 1.0 is the first |

## 4. Rules

4.1 An archived text is **not edited**. A typo is not fixed in place; a fix is a new version.

4.2 Links point to the current text, never to the archive. An archived text is linked only to
show a customer the version that customer accepted.

4.3 The archive is inside `check:links`: a link there must not break either.

4.4 Git history also holds every text; the folder exists so a version can be shown without
reading the history.

4.5 Correspondence about a data subject request is not archived; only published texts are kept.

## 5. Sources and status

| Item | Value |
|---|---|
| Basis | KVKK article 10 and GDPR article 13 transparency, and the need to show a party the text it accepted. No source text was adapted |
| Last checked | 2026-12-14 |
| Status | **draft — awaiting legal review**. Not legal advice. |
| Companion texts | [legal/README.md](../README.md), [terms of service](../terms-of-service.en.md) |

*Last updated: 2026-12-14.*
