# Legal texts

Draft terms of service and privacy notices for Architect Studio, in Turkish and in English.
They are written, but they are **not legal advice and not reviewed by a lawyer**.

| File | What it is |
|---|---|
| [`terms-of-service.tr.md`](terms-of-service.tr.md) | Kullanım koşulları (Türkçe) |
| [`terms-of-service.en.md`](terms-of-service.en.md) | Terms of service (English) |
| [`privacy-notice.tr.md`](privacy-notice.tr.md) | KVKK aydınlatma metni, GDPR karşılıkları parantezde |
| [`privacy-notice.en.md`](privacy-notice.en.md) | KVKK + GDPR notice, combined |

Each file starts with a version number and an effective date, and ends with a "last
updated" line. A change means a new version number and a new effective date.

## Sources

Nothing here was written from zero. Each document adapts a published text:

| Document | Source | Licence |
|---|---|---|
| Terms of service, both languages | [Common Paper Terms of Service](https://commonpaper.com/standards/terms-of-service) and [Common Paper Cloud Service Agreement](https://commonpaper.com/standards/cloud-service-agreement) — structure and the liability and indemnity sections | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Privacy notice, both languages | [Automattic legalmattic, `Privacy-Policy.md`](https://github.com/Automattic/legalmattic) — section skeleton and plain language | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Privacy notice, Turkish | KVKK [Aydınlatma Yükümlülüğünün Yerine Getirilmesi Rehberi](https://www.kvkk.gov.tr/SharedFolderServer/CMSFiles/a569a068-c079-4189-b134-f57bc727af7d.pdf) (KVKK Yayınları No. 60, March 2025) and the [Tebliğ of 10 March 2018, No. 30356](https://www.kvkk.gov.tr/Icerik/4132/aydinlatma-yukumlulugunun-yerine-getirilmesinde-uyulacak-usul-ve-esaslar-hakkinda-teblig) | public text, quoted as law |
| Privacy notice, English | [GDPR, Regulation (EU) 2016/679](https://eur-lex.europa.eu/eli/reg/2016/679/oj), article 13 elements and articles 15–22 | public law |
| Processing terms | [Common Paper Data Processing Agreement](https://commonpaper.com/standards/data-processing-agreement) — processor obligations | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

**Attribution.** The two privacy notices are adaptations of the Automattic legalmattic
`Privacy-Policy.md`, licensed CC BY-SA 4.0. The adaptation is shared under the same
licence, and the credit and the licence link are written at the end of both files. If you
edit the privacy text further, keep that credit and that licence: the share-alike term
follows the text.

The terms of service are an adaptation of Common Paper material under CC BY 4.0. The credit
is written at the end of both files. CC BY 4.0 needs credit and a licence link; it does not
force the same licence on the adaptation.

## Fields to fill in

The texts are complete except for facts about the business that do not exist yet in the
repository. Each gap is marked `⟨DOLDUR: …⟩`. Do not publish a text with a bracket in it.

| Field | Where |
|---|---|
| Trade name (ticaret unvanı) | terms-of-service 1, privacy-notice 1 |
| Registered address (kayıtlı adres) | terms-of-service 1, privacy-notice 1 |
| Tax office and tax number (vergi dairesi / vergi numarası) | terms-of-service 1, privacy-notice 1 |
| Trade registry and MERSİS number | terms-of-service 1 |
| EU representative under GDPR article 27, or a statement that none is appointed | privacy-notice 1 (English) |
| VERBİS registration number, or the exemption ground | privacy-notice 1. **Exemption status is to be confirmed** (teyit edilecek) |
| Supplier regions: Neon, Render, Cloudflare R2, Polar | privacy-notice 4 |
| Pricing page address | terms-of-service 2.2 |
| Effective date (yürürlük tarihi), in every file | header of each document |

The VERBİS question: a sole trader whose processing is only occasional and does not involve
special categories of data can fall under the exemption in KVKK article 28(2), but the
ground must be checked against the current Board decision on the exemption limit and
against the actual processing. Until that check is done, the text must not claim an
exemption. See the KVKK page on
[registration exemptions](https://www.kvkk.gov.tr/Icerik/2044/Veri-Sorumlulugu-Siciline-Kayit-Istisnalari).

## Before publishing

1. A lawyer reads both languages, with attention to consumer law: the limitation of
   liability and the mandatory jurisdiction clause do not fully apply when the customer is
   a consumer (Law No. 6502, article 6 on unfair terms, and the consumer arbitration
   committees).
2. The liability cap in the terms of service is the fee paid in the last 12 months. Check
   that this matches the pricing page before the page goes live.
3. Check that the sub-processor list matches the deployment in `render.yaml` and the
   environment variables, and that each supplier's DPA is signed or accepted.
4. Fill every `⟨DOLDUR: …⟩` field.
5. Publish the texts at a stable URL, link them from the sign-up form and the footer, and
   keep the old versions available for customers who accepted them.
6. A change to a text needs a new version number, a new effective date, and the notice
   described in section 15 of the terms of service.
7. The support promise is a **response** within 3 business days, not a resolution. Do not
   let a marketing page turn it into a SLA.
