# Sub-Processor List — Architect Studio

**Version 1.0 · Effective date: ⟨DOLDUR: effective date⟩**

This list shows the suppliers that process personal data for Architect Studio, where they are,
what they receive and how the list changes. The controller gives general authorisation for
these suppliers ([data processing agreement](dpa.en.md) §3.4).

## 1. The list

| Supplier | Service | Receives | Region | Basis |
|---|---|---|---|---|
| Neon | PostgreSQL database | account, session, usage and quota records, generated content, billing records | ⟨DOLDUR: Neon region⟩ | SCCs + DPA |
| Render | application hosting | request, IP address, server log | Frankfurt, Germany (`render.yaml`) | SCCs + DPA |
| Cloudflare R2 | file storage for the ZIP packages | generated packages, content-addressed key | ⟨DOLDUR: R2 region⟩ | SCCs + DPA |
| Polar | payment and subscription | e-mail, subscription identifier, invoice data; card data stays with Polar | ⟨DOLDUR: Polar region⟩ | SCCs + DPA |
| GitHub | sign-in with a GitHub account (OAuth) | the GitHub id, e-mail, name and avatar the account shares | ⟨DOLDUR: GitHub region⟩ | SCCs + DPA |
| Tavily | web search, only on a request with `webSearch: true` | the search query, the caller's IP address | ⟨DOLDUR: Tavily region⟩ | only with search on; the supplier's DPA |
| Brave Search | web search, only with `webSearch: true` and Brave selected as provider | the search query, the caller's IP address | ⟨DOLDUR: Brave region⟩ | only with search on; the supplier's DPA |

Notes:

- The Tavily and Brave rows apply only when web search is on. With search off, no query leaves
  the Service and neither supplier receives data.
- The GitHub row applies only to a customer who signs in with GitHub.
- No row holds card data: the payment page is Polar's own surface.

## 2. Region and transfer

Every supplier in the list stores or processes data outside Türkiye. A transfer relies on an
adequacy decision, on appropriate safeguards and, where the law still requires it, on
[explicit consent](explicit-consent.en.md), under KVKK article 9. On the GDPR side the Standard
Contractual Clauses of Implementing Decision (EU) 2021/914 (module two) and a transfer impact
assessment apply. A copy of the safeguards is available from furkanarslangray@gmail.com.

## 3. How the list changes

3.1 A supplier is added, removed or moved, or a region changes: this file gets a new version
number and a new effective date.

3.2 The change is announced at least **30 days** before it applies, by e-mail and on this page.
The announcement names the supplier, its service, its region and the date of the change.

3.3 The controller may **object** within those 30 days by writing to
furkanarslangray@gmail.com. Where the objection has a good ground, that supplier is not used for
that controller. If the objection is not accepted, the controller may end the agreement and the
fee for the remaining period is refunded.

3.4 An urgent security event does not wait 30 days: the change is announced the same day, with
the reason.

3.5 Earlier versions are kept in the [archive](archive/README.en.md).

## 4. Sources and status

| Item | Value |
|---|---|
| Source | article 28(2) sub-processor terms of the [Common Paper DPA](https://commonpaper.com/standards/data-processing-agreement) and GDPR article 28(2); written to the law |
| Licence of the source | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Last checked | 2026-12-14 |
| Status | **draft — awaiting legal review**. Not legal advice. |
| Companion texts | [data processing agreement](dpa.en.md), [privacy notice](privacy-notice.en.md), [explicit consent](explicit-consent.en.md) |

*Last updated: 2026-12-14.*
