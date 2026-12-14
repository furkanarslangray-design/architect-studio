# Privacy Notice — Architect Studio

**Version 1.0 · Effective date: ⟨DOLDUR: effective date⟩**

This notice explains how personal data is processed when you use Architect Studio, the
cloud service and the `archstudio` command line tool (the "Service"). It covers two
regimes at the same time: the Turkish Personal Data Protection Law No. 6698 ("KVKK") and
the EU General Data Protection Regulation ("GDPR"). Where the two differ, both rules are
written out.

This notice is information, not consent. It is given at the moment your data is collected,
as KVKK article 10 and GDPR article 13 require.

## About text conventions in this file

- **Controller** — the person who decides why and how personal data is processed. Under the
  KVKK this is the "veri sorumlusu".
- **Processor** — a company that processes data only on the controller's instructions. Under
  the KVKK this is the "veri işleyen".
- **Data subject** — the person the data is about. Under the KVKK this is the "ilgili kişi".

## 1. Who is responsible for your data

| Item | Value |
|---|---|
| Controller | Furkan Arslangray, sole trader (şahıs şirketi) |
| Trade name | ⟨DOLDUR: trade name⟩ |
| Registered address | ⟨DOLDUR: registered address⟩ |
| Tax office and number | ⟨DOLDUR: tax office / tax number⟩ |
| E-mail | furkanarslangray@gmail.com |
| Data protection officer | None appointed; write to the e-mail address above |
| Representative in the EU (GDPR article 27) | ⟨DOLDUR: EU representative, or a statement that none is appointed⟩ |
| VERBİS registration | ⟨DOLDUR: VERBİS registration number, or the exemption ground — to be confirmed⟩ |

## 2. What we collect

| Category | What it contains | Where it comes from |
|---|---|---|
| Account data | e-mail address, password hash, account identifier, plan | you, at sign-up |
| Session data | session cookie or token, IP address, user agent, last sign-in time | your browser |
| Usage data | requests, generated packages, bytes, token counts, quota consumption | the Service |
| Content | the idea, `ArchState` JSON, repository paths and generated output you send or receive | you |
| Error data | stack traces, failed request identifiers, timing | the Service |
| Billing data | subscription identifier, plan, invoice status — **no card data** | Polar, the payment provider |
| Support data | the messages you send to support | you |

We do not ask for special categories of data (health, religion, political opinion, and the
like) and you should not send them. If you put such data in an idea or a repository, you
decide to do so, and section 5 tells you what that means for you.

## 3. Why we process it, and on what legal basis

| Purpose | KVKK basis (article 5 / 6) | GDPR basis (article 6) |
|---|---|---|
| Create and run your account, sign you in | Necessary for the performance of a contract, art. 5(2)(c) | Contract, art. 6(1)(b) |
| Provide the Service: generate a package, apply quotas, store your project | Contract, art. 5(2)(c) | Contract, art. 6(1)(b) |
| Charge you and keep the accounting record | Contract and legal obligation, art. 5(2)(c) and (ç) | Contract and legal obligation, art. 6(1)(b) and (c) |
| Keep the Service secure: rate limits, abuse detection, error logs | Legitimate interest, art. 5(2)(f) | Legitimate interest, art. 6(1)(f) |
| Answer support messages | Legitimate interest and contract, art. 5(2)(f) and (c) | Legitimate interest and contract, art. 6(1)(f) and (b) |
| Send a service notice: a change to these terms, a security event | Legal obligation and legitimate interest | Legal obligation and legitimate interest, art. 6(1)(c) and (f) |
| Improve the product from aggregated, de-identified numbers | Legitimate interest, art. 5(2)(f) | Legitimate interest, art. 6(1)(f) |

We do not train a model on your content, and we do not sell personal data. The Service
operates no model of its own and holds no provider key. A model runs only when you send
your own key and base URL (BYOK): the call then goes from our server to the provider you
chose, under your account at that provider, and your key is used for that call and never
stored. That provider is your own processor choice, not our sub-processor, and its own
privacy terms apply. Marketing e-mail is sent only if you asked for it, and you can stop it
at any time.

## 4. Who receives your data

We share data with the suppliers below, and with nobody else, except where the law
requires it.

| Supplier | Role | What it receives | Where it is |
|---|---|---|---|
| Neon | database | account, usage, content and billing records | ⟨DOLDUR: region⟩ |
| Render | hosting | requests, logs | Frankfurt, Germany |
| Cloudflare R2 | file storage | generated ZIP packages | ⟨DOLDUR: region⟩ |
| Polar | payment and subscription | e-mail, subscription identifier, invoice data | ⟨DOLDUR: region⟩ |
| GitHub | sign-in with a GitHub account (OAuth) | GitHub account id, e-mail, name and avatar the account shares | ⟨DOLDUR: region⟩ |
| Tavily, Brave | web search, only when the caller turns it on | the search query and the caller's IP address | ⟨DOLDUR: region⟩ |

The last row applies only to a request that sets `webSearch: true`; with web search off, no
query leaves the Service. The full list, with the change procedure and the objection right,
is in [sub-processors.en.md](sub-processors.en.md).

Each supplier is a **processor** under the KVKK and under GDPR article 28. Each one is
bound by a data processing agreement that limits it to our instructions. For the GDPR side
we use the [Common Paper Data Processing Agreement](https://commonpaper.com/standards/data-processing-agreement)
as the standard set of processor terms, completed with the supplier's own DPA where the
supplier requires its own signature.

**Transfer abroad.** The suppliers above store data outside Türkiye. Under KVKK article 9 an
abroad transfer needs an adequacy decision of the Board, or, without one, appropriate
safeguards and — where the law still requires it — the explicit consent of the data
subject. Under the GDPR the transfer relies on the Standard Contractual Clauses of
Commission Implementing Decision (EU) 2021/914 (module two: controller to processor), plus
a transfer impact assessment. Write to furkanarslangray@gmail.com for a copy of the
safeguards that apply to your data.

We do not share data with an advertiser, a data broker or an analytics network. The
Service sets no third-party analytics or advertising cookie.

## 5. Your content and other people's data

When you send a repository or an idea, you may include personal data of other people. You
are the controller of that data, and we process it as your processor, on your instructions.
You must have a legal basis for sending it. Do not send special categories of data or data
of children.

## 6. How long we keep it

| Data | Retention |
|---|---|
| Account and session data | while the account exists, then 30 days |
| Content and generated packages | until you delete them or delete the account, then 30 days |
| Usage and quota records | 24 months |
| Error and request logs | 30 days |
| Billing and invoice records | 10 years, as Turkish commercial and tax law requires |
| Support messages | 3 years after the last message |
| Backups | 30 days, then overwritten |

When a period ends, the data is deleted or made anonymous.

## 7. Cookies and local storage

The Service uses only cookies and local storage that are strictly necessary: a session
cookie to keep you signed in, and a browser entry that holds the canvas you are editing. No
advertising cookie, no cross-site tracking cookie and no third-party analytics cookie is
set. Because only necessary cookies are used, no consent banner is shown. You can clear
them in your browser at any time; you will then be signed out.

## 8. Security and data breaches

Access is limited to the person who needs it, transport is encrypted (TLS), passwords are
stored as hashes, and payment card data never reaches us. No system is perfectly secure,
and we do not promise that a breach will not happen.

If a breach is likely to put your rights at risk, we notify you without undue delay, and we
notify the competent authority: the Turkish Personal Data Protection Board within **72
hours** of learning about it (KVKK article 12 and the Board's decision of 24 January 2019,
numbered 2019/10), and the supervisory authority under GDPR article 33 within **72 hours**.

## 9. Children

The Service is for people aged **18 and over**. We do not knowingly collect data of a
child. If you believe a child has an account, write to furkanarslangray@gmail.com and we
delete the account and its data.

## 10. Automated decisions

We make no decision about you by automated means that produces a legal effect or a
similarly significant effect (GDPR article 22, KVKK article 11(g)). Quotas and rate limits
are applied by software, but they do not decide your rights.

## 11. Your rights

Under **KVKK article 11** you have the right to:

a. learn whether your personal data is processed;
b. ask for information about it if it is processed;
c. learn the purpose of processing and whether the data is used for that purpose;
d. know the third parties in Türkiye or abroad to whom the data is transferred;
e. ask for correction of data that is incomplete or wrongly processed;
f. ask for deletion or destruction of the data under KVKK article 7;
g. ask that the correction and the deletion be notified to the third parties the data was
   transferred to;
h. object to a result that is against you and that comes only from automated analysis;
i. claim compensation for the damage caused by processing that breaks the law.

Under the **GDPR** you have the right to: access (article 15), rectification (article 16),
erasure (article 17), restriction (article 18), data portability (article 20), object
(article 21), and to be free from a decision based only on automated processing (article
22). You also have the right to withdraw a consent you gave, at any time, without affecting
processing done before the withdrawal (article 7(3)), and the right to lodge a complaint
with a supervisory authority (article 77).

## 12. How to use your rights

12.1 Send your request to **furkanarslangray@gmail.com**. Write in Turkish or in English,
and tell us which right you use and which data the request is about.

12.2 We answer within **30 days**, free of charge. Under the GDPR the deadline is one month
from the request, and it may be extended by two further months for a complex request, with
notice to you.

12.3 We may ask for information that proves the request comes from you. We do not use that
information for anything else.

12.4 If you are not satisfied with the answer, you may complain to the **Turkish Personal
Data Protection Board** (Kişisel Verileri Koruma Kurulu) through the channels at
[kvkk.gov.tr](https://www.kvkk.gov.tr), or, under the GDPR, to the supervisory authority of
the country where you live, where you work, or where the alleged breach happened.

## 13. Changes to this notice

If we change this notice, we publish a new version number and a new effective date in this
file, and we write the date of the last update at the end. A material change is announced
by e-mail or in the Service before it applies.

## 14. Contact

Furkan Arslangray — furkanarslangray@gmail.com

---

## 15. Sources and status

| Item | Value |
|---|---|
| Source | [Automattic legalmattic, `Privacy-Policy.md`](https://github.com/Automattic/legalmattic) — section skeleton and plain language |
| Second source | [KVKK Aydınlatma Yükümlülüğünün Yerine Getirilmesi Rehberi](https://www.kvkk.gov.tr/SharedFolderServer/CMSFiles/a569a068-c079-4189-b134-f57bc727af7d.pdf) and the [Tebliğ of 10 March 2018, No. 30356](https://www.kvkk.gov.tr/Icerik/4132/aydinlatma-yukumlulugunun-yerine-getirilmesinde-uyulacak-usul-ve-esaslar-hakkinda-teblig) for the KVKK side, and the [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj) for articles 13 and 15-22 |
| Licence of the source | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) for legalmattic; this adaptation is shared under the same licence, so keep the credit and the licence link |
| Last checked | 2026-12-14 |
| Status | **draft — awaiting legal review** (hukukçu onayı bekliyor). Not legal advice. |
| Companion texts | [terms of service](terms-of-service.en.md), [explicit consent](explicit-consent.en.md), [DPA](dpa.en.md), [sub-processors](sub-processors.en.md) |

*Last updated: 2026-12-14.*
