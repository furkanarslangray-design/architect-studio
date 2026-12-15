# Terms of Service — Architect Studio

**Version 1.0 · Effective date: ⟨DOLDUR: effective date⟩**

These Terms of Service ("Terms") are an agreement between you ("Customer", "you") and the
provider named in section 1 ("Provider", "we", "us"). They govern the Architect Studio
cloud service, the `archstudio` command line tool, and any related software we make
available to you (together, the "Service").

By creating an account, accepting these Terms on the sign-up page, or using the Service,
you accept these Terms. If you do not accept them, do not use the Service.

## 1. The provider

| Item | Value |
|---|---|
| Provider | Furkan Arslangray, sole trader (şahıs şirketi) |
| Trade name | ⟨DOLDUR: trade name⟩ |
| Registered address and service address | ⟨DOLDUR: registered address⟩ |
| Tax office and tax number | ⟨DOLDUR: tax office / tax number⟩ |
| Trade registry and MERSİS number | ⟨DOLDUR: trade registry / MERSİS number⟩ |
| Contact | furkanarslangray@gmail.com |

## 2. The Service

2.1 **What it is.** The Service turns a description, an `ArchState` JSON document or an
existing repository into a generated package: an architecture document, ADRs, OpenAPI,
AsyncAPI and Prisma contracts, a Mermaid diagram, task packets and a deterministic ZIP.
The same pipeline is available as a cloud service and as the command line tool.

2.2 **Plans.** Three plans are on sale today: Free, Pro and Team. Startup and Business
are part of the product model but **not on sale yet**: they cannot be bought, and this
document does not sell them. Each plan sets a monthly quota per action, shown on the
pricing page at the time of purchase: ⟨DOLDUR: pricing page address⟩. A quota is
consumed by use and does not carry over to the next month unless the pricing page says
it does. There is no credit balance: quotas are monthly counters.

2.3 **Free plan and trial.** The Free plan and any trial period are provided without a
fee, as they are, and may be changed or withdrawn at any time. Section 11 applies to them
in full.

2.4 **Changes to the Service.** We may add, change or remove features. We do not promise
that a feature will stay available, and we do not promise any particular output.

2.5 **Beta features.** Features marked beta, preview or experimental may be unstable, may
change without notice and may be removed. Do not use them for production work.

## 3. Accounts

3.1 You must be at least 18 years old and able to enter into a contract to use the
Service.

3.2 You must give accurate account information, keep your credentials secret, and tell us
at once about any unauthorised use. You are responsible for activity under your account.

3.3 One account belongs to one person or one legal entity. You may not share an account
between separate organisations, and you may not resell access to the Service.

## 4. Acceptable use

You may not, and may not let a third party:

a. use the Service to break any law, to infringe a right, or to build a system that is
   unlawful in the place where it is used;
b. upload malware, or content you have no right to upload;
c. attempt to reach data of another customer, or to bypass a quota, a rate limit or an
   authentication control;
d. reverse engineer, decompile or scrape the Service, except where the law allows it and
   you cannot contract out of that right;
e. use the Service to send unsolicited messages, or to attack a network or a host;
f. overload the Service, or use it in a way that degrades it for other customers;
g. use the output to train or improve a competing architecture-generation product without
   our written consent.

We may suspend or limit access when we reasonably believe a use breaks this section, or
when a use puts the Service or another customer at risk.

## 5. Customer content and generated output

5.1 **Your input.** You keep all rights in the content you send to the Service ("Customer
Content"). You grant us a licence to store, copy and process Customer Content only to
operate the Service, to give you support, to keep records required by law, and to protect
the Service.

5.2 **Generated output.** Subject to your payment of the applicable fees and to these
Terms, we assign to you our rights in the output the Service generates for you
("Output"). Where an assignment is not possible, we grant you a perpetual, worldwide,
royalty-free licence to use the Output for any purpose. Open-source components inside the
Output keep their own licences.

5.3 **Similar output.** The Service is a generative system. Different customers may
receive similar or identical Output from similar input. Nothing in this section gives you
exclusive rights against such Output, and nothing here is a promise of uniqueness.

5.4 **Your responsibility for the Output.** See section 6. It applies to every use of the
Service.

## 6. The Output is yours to verify, and yours to answer for

6.1 **No guarantee of correctness.** The Output is produced by a deterministic pipeline
of templates, generators and validators from your input. The Service itself calls no
language model and holds no model provider key. A model is used in one case only: when
you send your own provider key and base URL with the request (BYOK, over the HTTP API, the
MCP client or the CLI). Then the request goes to that provider under your account, your
key is used for that call only and is never stored. We do not guarantee that the Output is correct,
complete, secure, free of defects, fit for a purpose, or compliant with any law,
regulation, standard or third-party right. Generated code can contain an error, an unsafe
default, an outdated dependency or a wrong assumption.

6.2 **You verify before you use.** You must review, test and validate the Output in your
own environment before you deploy it, publish it or rely on it. That review includes
compiling and running it, checking its security, checking its licences, and checking that
it meets the rules that apply to you.

6.3 **You are responsible for use.** You are responsible for every use you make of the
Output, and for every consequence of that use. To the extent the law allows, you bear the
loss and damage that comes from using the Output, including loss caused by a defect, a
security weakness, a legal problem or an unsuitability of the Output.

6.4 **Indemnity.** To the extent the law allows, you will defend and indemnify the
Provider against a third-party claim, and against the cost of that claim (reasonable legal
fees included), that arises from (a) Customer Content you were not entitled to send,
(b) your use of the Output, (c) a system you built with the Output, or (d) your breach of
section 4 or section 6. The Provider will tell you about the claim without delay and will
let you lead the defence, provided you do not settle in a way that admits fault of the
Provider without our written consent.

## 7. Third-party services

7.1 The Service uses third parties: Polar for payment and subscriptions, Neon for the
PostgreSQL database, Render for hosting (region Frankfurt, Germany), Cloudflare R2 for
file storage, and GitHub for sign-in with a GitHub account. When the caller turns on web
search, the query goes to Tavily or Brave. The current list, with regions and the change
procedure, is in [sub-processors.en.md](sub-processors.en.md) and in the
[privacy notice](privacy-notice.en.md).

7.2 We are not responsible for a third-party service. An outage, a change of price or a
change of terms at a third party is outside our control. Section 11 applies to any claim
that comes from such a service.

7.3 Your payment relationship with Polar is also governed by Polar's own terms. We never
receive or store your card details.

## 8. Fees, billing and refunds

8.1 **Fees.** Fees for a paid plan are the amounts shown on the pricing page when you
subscribe. Fees are charged in advance for each billing period through Polar. Prices may
change; a change applies from your next billing period, and we tell you before it applies.

8.2 **Taxes.** Fees do not include taxes unless the checkout says so. You pay the taxes
that apply to your purchase, except taxes on our income.

8.3 **Late payment and suspension.** If a payment fails, we may suspend the paid features
until the payment succeeds. Data kept for you is handled as described in section 9.

8.4 **Refunds and the right of withdrawal.** The Service is a digital service supplied
immediately. Where the law gives you a right of withdrawal, you ask for it explicitly when
the Service starts to be supplied, and you accept that the right of withdrawal is lost
once the digital content has been supplied. In other words: a refund is not available for
a billing period that has already been supplied, except where the law requires it or where
we choose to give one. Unused quota is not refundable.

8.5 **Downgrades and cancellation.** You may cancel at any time. Cancellation stops the
next charge; the current period runs to its end. Downgrading a plan applies from the next
billing period.

## 9. Term, suspension and termination

9.1 These Terms apply while you use the Service. A paid plan runs for the billing period
you bought and renews for the same period unless you cancel before the renewal.

9.2 You may stop using the Service at any time and delete your account.

9.3 We may suspend or terminate your access if (a) you materially breach these Terms and
do not cure the breach within 10 days of our notice, (b) you do not pay, (c) the law
requires it, or (d) your use creates a security or legal risk to the Service or to another
customer. Where the risk is not urgent, we give notice first.

9.4 On termination we delete or anonymise personal data as described in the
[privacy notice](privacy-notice.en.md). Output you already downloaded stays with you.
Sections 5.2, 6, 8.4, 10, 11, 12, 14, 16 and 17 survive termination.

## 10. Support

10.1 Support is given by e-mail at furkanarslangray@gmail.com.

10.2 **We answer within 3 business days.** That is a response commitment: we will read
your message and reply in 3 business days. It is not a resolution commitment. The time
needed to solve an issue depends on the issue, and no resolution time is promised.

10.3 Business days are Monday to Friday, excluding official holidays in the Republic of
Türkiye.

## 11. Warranties and disclaimers

11.1 The Service is provided **"as is"** and **"as available"**. To the extent the law
allows, we disclaim every express or implied warranty, including any warranty of
merchantability, fitness for a particular purpose, title, accuracy and
non-infringement.

11.2 We do not promise that the Service will be uninterrupted, timely, error-free or
secure, that a defect will be corrected, or that the Service will keep any particular
data. **There is no service level agreement (SLA).** There is no credit or penalty for
downtime unless a separate written agreement says so.

11.3 You are responsible for keeping your own copies of the Output and of any Customer
Content you need.

11.4 Nothing in these Terms limits a right that the law does not allow to be limited,
including the rights of a consumer under Turkish law where the customer is a consumer.

## 12. Limitation of liability

12.1 To the extent the law allows, the total liability of the Provider, of its employees
and of its suppliers, for all claims under or in connection with these Terms, is limited
to the fees you paid for the Service in the **12 months** before the event that gave rise
to the claim.

12.2 To the extent the law allows, neither party is liable for indirect or consequential
loss, loss of profit, loss of revenue, loss of business, loss of goodwill, loss of data,
or the cost of substitute services.

12.3 These limits apply whatever the legal ground of the claim is — contract, tort,
strict liability or otherwise — and they apply together with section 11. They do not
apply to (a) a party's indemnity obligation under section 6.4, (b) a breach of section
14, (c) wilful misconduct or gross negligence, or (d) a liability that the law does not
allow to be limited.

## 13. Confidentiality

13.1 "Confidential information" is non-public information that one party gives the other
and marks as confidential, or that a reasonable person would treat as confidential —
including the content of a repository you send us.

13.2 Each party keeps the other's confidential information secret, uses it only for these
Terms, and gives access only to the people who need it. This does not apply to information
that is public through no fault of the receiving party, that the receiving party already
had, or that the law or a court requires to be disclosed. In that last case the receiving
party gives notice where it lawfully can.

13.3 These obligations last for 3 years after the information is received. They last
longer for a trade secret, for as long as the law protects it.

## 14. Intellectual property

14.1 We keep all rights in the Service: the software, the pipeline, the prompts, the
documentation, the name and the logo. Nothing in these Terms transfers those rights.

14.2 The source code of Architect Studio is published under the Apache License 2.0, and
third-party components keep their own licences. A licence to that source code is not
restricted by these Terms; these Terms govern the hosted Service.

14.3 If you send us a suggestion, we may use it without obligation. You keep the rights in
your own content (section 5.1).

## 15. Changes to these Terms

15.1 We may change these Terms. A change is published in this file with a new version
number and a new effective date, and the date of the last update is written at the end of
the file.

15.2 If a change materially reduces your rights, we tell you by e-mail or in the Service
at least 15 days before the new effective date.

15.3 A change applies from its effective date. If you do not accept a change, you may stop
using the Service and cancel before the effective date. Continued use after the effective
date is acceptance.

## 16. Governing law and jurisdiction

16.1 These Terms and any dispute that arises from them, or in connection with them, are
**governed by the laws of the Republic of Türkiye**, excluding its rules on the conflict of
laws.

16.2 The parties submit to the **exclusive jurisdiction of the courts and enforcement
offices of Istanbul**. A claim must be brought there, and nowhere else, subject only to a
mandatory rule of Turkish law that gives another court jurisdiction (for example a
consumer forum, where the customer is a consumer).

16.3 The United Nations Convention on Contracts for the International Sale of Goods does
not apply.

## 17. General

17.1 **Entire agreement.** These Terms, the pricing page and the privacy notice are the
whole agreement about the Service. They replace earlier statements about it.

17.2 **Order of precedence.** If these Terms and another document disagree, these Terms
win, unless the other document is a signed agreement that says otherwise.

17.3 **Severability.** If a provision is found invalid or unenforceable, it is limited or
removed to the smallest extent needed, and the rest of these Terms stays in force.

17.4 **No waiver.** A failure to enforce a provision is not a waiver of it.

17.5 **Assignment.** You may not assign these Terms without our written consent. We may
assign them to a successor of the business, with notice to you.

17.6 **Notices.** A notice to us goes to furkanarslangray@gmail.com. A notice to you goes
to the e-mail address of your account, or is posted in the Service.

17.7 **Force majeure.** Neither party is liable for a delay caused by an event outside its
reasonable control, provided the affected party gives notice and makes reasonable efforts
to continue.

17.8 **Language.** These Terms are published in Turkish and in English. The two texts have
the same content. If they differ, the Turkish text prevails, except where the law requires
otherwise.

## 18. Contact

Furkan Arslangray — furkanarslangray@gmail.com

---

## 19. Sources and status

| Item | Value |
|---|---|
| Source | [Common Paper Terms of Service](https://commonpaper.com/standards/terms-of-service) and [Common Paper Cloud Service Agreement](https://commonpaper.com/standards/cloud-service-agreement) — structure, liability cap, indemnity |
| Licence of the source | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| This document | adaptation, shared under the same terms; the source needs credit and a licence link, not the same licence on the adaptation |
| Last checked | 2026-12-14 |
| Status | **draft — awaiting legal review** (hukukçu onayı bekliyor). Not legal advice. |
| Companion texts | [privacy notice](privacy-notice.en.md), [pre-contract information](pre-contract-information.en.md), [withdrawal form](withdrawal-form.en.md), [DPA](dpa.en.md) |

*Last updated: 2026-12-14.*
