# Legal texts

Draft terms, privacy notices and the related forms for Architect Studio, in Turkish and in
English. Written, but **not legal advice and not reviewed by a lawyer**.

Every file starts with a version number and an effective date, ends with a "last updated" line, and
carries a "Sources and status" section: the adapted source, its licence, the link, the last check
date (2026-12-14) and the status (draft, awaiting legal review).

## 1. Files

| Document | Turkish | English | What it is |
|---|---|---|---|
| Terms of service | [`terms-of-service.tr.md`](terms-of-service.tr.md) | [`terms-of-service.en.md`](terms-of-service.en.md) | contract for the paid service: output "as is", customer verifies, liability cap, Istanbul courts |
| Privacy notice | [`privacy-notice.tr.md`](privacy-notice.tr.md) | [`privacy-notice.en.md`](privacy-notice.en.md) | KVKK article 10 elements with GDPR article 13 next to them |
| Pre-contract information | [`pre-contract-information.tr.md`](pre-contract-information.tr.md) | [`pre-contract-information.en.md`](pre-contract-information.en.md) | distance-sales form: seller, service, total price, performance, withdrawal, complaints |
| Withdrawal form | [`withdrawal-form.tr.md`](withdrawal-form.tr.md) | [`withdrawal-form.en.md`](withdrawal-form.en.md) | the annex-2 notice a consumer sends to withdraw |
| Explicit consent | [`explicit-consent.tr.md`](explicit-consent.tr.md) | [`explicit-consent.en.md`](explicit-consent.en.md) | two separate consents: transfer abroad (KVKK article 9) and marketing e-mail |
| Data processing agreement | [`dpa.tr.md`](dpa.tr.md) | [`dpa.en.md`](dpa.en.md) | controller to processor terms with every GDPR article 28 element |
| Sub-processors | [`sub-processors.tr.md`](sub-processors.tr.md) | [`sub-processors.en.md`](sub-processors.en.md) | supplier, region, data, 30-day change notice, objection right |
| Third-party licenses | [`third-party-licenses.tr.md`](third-party-licenses.tr.md) | [`third-party-licenses.en.md`](third-party-licenses.en.md) | Apache-2.0 and the licences read from the installed packages |
| Archive procedure | [`archive/README.md`](archive/README.md) | [`archive/README.en.md`](archive/README.en.md) | how an earlier version is kept and shown |

## 2. Sources, licences and status

| Document | Source | Licence of the source | Last checked | Status |
|---|---|---|---|---|
| Terms of service | [Common Paper Terms of Service](https://commonpaper.com/standards/terms-of-service) and [Cloud Service Agreement](https://commonpaper.com/standards/cloud-service-agreement) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2026-12-14 | draft, awaiting legal review |
| Privacy notice | [Automattic legalmattic, `Privacy-Policy.md`](https://github.com/Automattic/legalmattic), plus the [KVKK guide](https://www.kvkk.gov.tr/SharedFolderServer/CMSFiles/a569a068-c079-4189-b134-f57bc727af7d.pdf), the [Tebliğ of 10 March 2018](https://www.kvkk.gov.tr/Icerik/4132/aydinlatma-yukumlulugunun-yerine-getirilmesinde-uyulacak-usul-ve-esaslar-hakkinda-teblig) and the [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) — the adaptation keeps it | 2026-12-14 | draft, awaiting legal review |
| Data processing agreement | [Common Paper Data Processing Agreement](https://commonpaper.com/standards/data-processing-agreement) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2026-12-14 | draft, awaiting legal review |
| Sub-processors | [Common Paper DPA](https://commonpaper.com/standards/data-processing-agreement), GDPR article 28(2) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2026-12-14 | draft, awaiting legal review |
| Pre-contract information, withdrawal form | Regulation on Distance Contracts (Official Gazette 27.11.2014, No. 29188), Law No. 6502 | written to the law, no adaptation | 2026-12-14 | draft, awaiting legal review |
| Explicit consent | KVKK articles 5 and 9, the Tebliğ, GDPR articles 6 and 49 | written to the law, no adaptation | 2026-12-14 | draft, awaiting legal review |
| Third-party licenses | repository `LICENSE`, root `package.json`, installed manifests | --- | 2026-12-14 | draft, awaiting legal review |
| Archive procedure | KVKK article 10, GDPR article 13 | written to the law | 2026-12-14 | draft |

**Attribution.** The privacy notice is an adaptation of the Automattic legalmattic
`Privacy-Policy.md` under CC BY-SA 4.0. Its credit and licence link sit at the end of both
language files, and the share-alike term follows the text: keep both if you edit it. The terms of
service and the DPA adapt Common Paper material under CC BY 4.0, which needs the credit and the
licence link but not the same licence on the adaptation.

## 3. What the texts say, and why

These sentences are written on purpose. Do not soften them in a marketing page.

| Claim | Where | Ground |
|---|---|---|
| The output is "as is"; you verify it in your own environment | terms §6, §11 | the pipeline is deterministic but the output is generated code |
| The customer indemnifies the provider | terms §6.4 | output is used outside our control |
| Liability is capped at the last 12 months of fees | terms §12 | Common Paper structure |
| No SLA, no uninterrupted service | terms §11.2 | no such commitment is operated |
| Support answers within 3 business days | terms §10 | a response commitment, not a resolution one |
| Disputes go to the Turkish law and the Istanbul courts | terms §16 | choice of the provider's law |
| The service calls no model unless the caller sends a key (BYOK) | terms §6.1, privacy §3 | the code holds no provider key |
| Plans on sale: Free, Pro, Team; Startup and Business not yet | terms §2.2, pre-contract §2.3 | only `POLAR_PRODUCT_PRO` and `POLAR_PRODUCT_TEAM` exist |
| No credit balance; quotas are monthly counters | terms §2.2, privacy §2 | no ledger in `packages/billing` |

## 4. Fields to fill in

Every gap is marked `⟨DOLDUR: …⟩`. This table is the only list; do not publish a text with a
bracket in it.

| Field | Files |
|---|---|
| Trade name (ticaret unvanı) | terms 1, privacy 1, pre-contract 1 |
| Registered address (kayıtlı adres) | terms 1, privacy 1, pre-contract 1 |
| Tax office and tax number | terms 1, privacy 1, pre-contract 1 |
| Trade registry and MERSİS number | terms 1, pre-contract 1 |
| Support telephone (or delete the row) | pre-contract 1 |
| Service web address | pre-contract 1 |
| Pricing page address | terms 2.2, pre-contract 3.1 |
| Effective date (yürürlük tarihi) | the header of every file, including `archive/README.md` |
| EU representative under GDPR article 27, or a statement that none is appointed | privacy 1 (English) |
| VERBİS registration number or exemption ground | privacy 1 — **exemption status is to be confirmed** (teyit edilecek) |
| Supplier regions: Neon, Cloudflare R2, Polar, GitHub, Tavily, Brave | privacy 4, sub-processors 1 |

Render's region is no gap: `render.yaml` sets `frankfurt`, and both files say Frankfurt, Germany.

The VERBİS question: a sole trader whose processing is occasional and does not involve special
categories can fall under the exemption of KVKK article 28(2), but the ground must be checked
against the current Board decision on the exemption limit and against the actual processing.
Until that check is done, no text claims an exemption. See the KVKK page on
[registration exemptions](https://www.kvkk.gov.tr/Icerik/2044/Veri-Sorumlulugu-Siciline-Kayit-Istisnalari).

## 5. Product work the texts depend on

The texts link to pages that do not exist yet. They are listed here, not built: nothing in this
folder changes code.

| Page | Why the texts need it | Blocks publication |
|---|---|---|
| Account deletion screen | privacy §11 and §12 promise erasure; the API has no delete endpoint, so the promise is not operable today | yes |
| Data download screen | privacy §11 (portability) and DPA §3.8 promise an export | yes |
| Pricing page | terms §2.2, pre-contract §3.1 link to it, with the price and the quota table | yes |
| Refund policy page | terms §8.4 and the pre-contract form describe a policy that has no page | yes |
| Sign-up and account screens | the legal texts and the check boxes (§3 of the explicit consent) have no UI | yes |
| Sub-processor change notice by e-mail | sub-processors §3.2 promises an announcement channel | no, once billing is on |

**AI disclosure.** There is no AI disclosure section in these texts. It is planned for a later
round; do not add one before that, and do not describe the product as AI-powered in a legal text
until the disclosure exists.

## 6. Before publishing

1. A lawyer reads both languages, with attention to consumer law: the liability cap and the
   Istanbul jurisdiction clause do not fully apply where the customer is a consumer (Law No.
   6502, article 6 and the consumer arbitration committees).
2. Check that the 12-month cap matches the pricing page, and that the plan list matches the Polar
   products (`POLAR_PRODUCT_PRO`, `POLAR_PRODUCT_TEAM`).
3. Check the sub-processor list against `render.yaml` and the environment variables, and confirm
   that each supplier's DPA is accepted or signed.
4. Fill every `⟨DOLDUR: …⟩` field and delete the row that does not apply.
5. Publish at a stable URL, link from the sign-up form and the footer, and keep old versions as
   `archive/README.md` describes.
6. A change needs a new version number, a new effective date and the notice in terms §15. A
   sub-processor change needs 30 days of notice.
7. Keep the support promise a response within 3 business days; do not let a page turn it into an
   SLA.
