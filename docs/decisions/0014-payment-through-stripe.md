# 0014: Payment through Stripe's hosted pages, three ways to pay

- Status: superseded by ADR 0022 and ADR 0023 on 2026-12-22; the code it describes has been removed
- Date: 2026-12-16
- Amends: 0005 (the offer), roadmap "decided for later phases" (no single-year pass)

## Context
ADR 0005 left the payment provider and the exact offer open. The site may not collect card
details itself (ADR 0010). Drake decided on 2026-12-16 to offer a monthly subscription, a
yearly subscription and a single year without renewal, and asked for the set-up that sells
best without tricks. `docs/research/payment-2026-12.md` compares providers and consumer rules;
`docs/research/pricing-structure-2026-12.md` covers what is known about presenting prices.

## Decision
- **Provider:** Stripe, with Frihetsplan as the seller. Lowest fees by a wide margin, the
  seller can use the VAT exemption for small turnover, payouts in kronor, and an EU contracting
  entity. Checkout, the customer portal (cancel, change card, receipts) and Swish are Stripe's
  hosted pages; no card detail touches our site or our functions.
- **The offer:**

  | Offer | Price incl. VAT | Renews | Pay with |
  | --- | --- | --- | --- |
  | Month | 49 kr per month | every month until cancelled | card |
  | Year, subscription | 399 kr per year | every year until cancelled | card |
  | One year | 399 kr once | never | card or Swish |

  Prices live in Stripe as three prices; the site shows them from one place
  (`apps/web/lib/erbjudanden.ts`). A subscription keeps the price it was started with.
- **Presentation** (from the research): two cards, month and year. The yearly card has a
  required choice between "one year, does not renew" and "renews every year", with nothing
  pre-selected. The yearly card carries a factual label (lowest price per month), no
  countdowns, no pre-ticked boxes, no trial with a card. The free calculators are the trial.
  The total is shown before any per-month equivalent.
- **Withdrawal:** inside 14 days the buyer gets the whole amount back by pressing a button on
  the account page (`angra-kop`), which is the withdrawal function distansavtalslagen
  2 kap. 10 a § requires. We do not keep a proportional share even though the law would allow
  it: simpler to explain and to build. A subscription is ended at the same time.
- **Access:** `tillgang.giltig_till` is the only thing the rest of the system reads. It is
  written by `stripe-webhook` from Stripe's signed messages: a paid single year adds twelve
  months after the current end; a paid subscription invoice gives access to the period's end
  plus three days of grace; a cancelled subscription keeps its paid time; a full refund takes
  back the time that payment bought. Every message can arrive twice or out of order without
  changing the result.
- **Where the code is:** `supabase/functions/` (Deno). The logic is in
  `_shared/betalning.ts`, which has no imports and is unit-tested; the entry points are thin.
  `tools/policy-test` runs the functions against a local database and a stand-in for Stripe.
- **Secrets** (Stripe's secret key, the webhook's signing secret, the three price ids, the
  site's address) are set as function secrets in the Supabase dashboard. They are never in the
  repository or in the site.

## Not built yet
- The reminder that the law on automatic renewal (2014:1449) requires at least one month
  before a yearly subscription's last day to cancel, and a courtesy reminder before a single
  year runs out. Stripe's own renewal email could not be confirmed to allow 30 days. Until
  this exists, the yearly subscription must stay switched off (`ERBJUDANDEN` in the site).
- Terms of sale reviewed by a lawyer, a receipt that states the VAT status, and a real Stripe
  account (needs the enskild firma).
- Counting checkouts started and completed per offer, card or Swish, and refunds: all of it
  can be read from Stripe; nothing is measured on the site.

## First run against a real Stripe sandbox, 2026-12-22
A Stripe account was opened. In its sandbox: one product, the three prices, the
webhook to the real project's `stripe-webhook` for the six events it handles, and the customer
portal (cancel at the end of the period, change card, receipts). The function secrets on the
real project hold the sandbox's values. Payment stays off on the site.

Run with a throwaway account and Stripe's test card, through the hosted checkout in a headless
browser:

| Step | Result |
| --- | --- |
| One year, 399 kr | Access for twelve months, purchase stored |
| Customer portal | A session address comes back |
| Withdrawal of the year | 399 kr refunded, access ends at once, purchase marked |
| Month, 49 kr | Access to the period's end plus the days of grace, renews |
| A second subscription | Refused (409) |
| Withdrawal of the month | Failed at first, see below; after the fix: subscription ended, 49 kr refunded, access ends |

Found:
- **The invoice no longer carries its payment.** This account's API version sends
  `invoice.paid` with `payment_intent` and `payments` both null, so the purchase was stored
  without a reference and could not be paid back. The payment is now fetched from
  `/v1/invoice_payments?invoice=` when the message has none (`hamtaBetalningForFaktura`).
- **The checkout offers Klarna and Amazon Pay** beside card, from the account's defaults.
  Swish was not offered in the sandbox. Which methods are on is set in the Stripe dashboard
  and has to be decided before going live; a subscription paid by invoice at Klarna has not
  been tested.
- The checkout shows the price, the product text and the box with our wording about the terms
  and the right of withdrawal, in Swedish.

The same day it was decided to sell nothing (ADR 0022). The sandbox values and the webhook were
removed and the Stripe account closed; the functions stay in the repository behind a switch.

## Alternatives considered
- A merchant of record (Paddle, Polar, Stripe Managed Payments): handles VAT, but costs 6 to 8
  percent, charges 25 percent VAT from the first sale and makes someone else the seller.
- Only one way to pay: simpler, but Swish needs a single payment and many prefer a
  subscription they can forget. Drake chose to offer all three.
- A free trial with a card: converts some more, and charges people who forgot. Rejected.

## Consequences
- Stripe processes personal data (email address, payment details) as its own controller for
  payments; `/integritet/` and `/villkor/` name it.
- Two shapes of Stripe's subscription and invoice objects are handled, because the fields for
  the period's end and the subscription id moved between API versions. The first test against
  a real Stripe test account must confirm which one the account sends.
- The monthly price is deliberately high relative to the year (the year is about a third
  cheaper), because a planner is used in bursts.
