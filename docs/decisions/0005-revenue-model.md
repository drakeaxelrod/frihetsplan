# 0005: Revenue from users, not from financial providers

- Status: accepted (model). The payment provider and the three ways to pay are in ADR 0014. The Phase 2 price test was dropped
  and the launch price set to 399 kr by ADR 0011.
- Date: 2026-12-14

## Context
The product has to pay for itself once built. The usual ways personal-finance sites make money
conflict with what this product promises:

- Affiliate links, referral fees and sponsored placements from banks, brokers, fund companies
  and insurers pay us to steer users toward a provider. That is a recommendation in practice,
  breaks "information, not advice" (`compliance.md`) and puts a conflict of interest behind
  every number.
- Display ads need third-party scripts and trackers, against the privacy promise, and pay little
  for a niche Swedish audience.
- Selling or sharing user data is ruled out by the product and by GDPR.

What users get from the product also has a clear yearly rhythm: rules change every year, and
a plan only stays useful if it is re-checked against the new rules and the user's new balances.

## Decision
Revenue comes from the people who use the product (and later, organisations that pay for their
members or employees to use it). Never from providers of financial products.

1. **Free, no account:** the single-question calculators (Phase 2 onward), complete and
   honest, not crippled demos. They bring people in from search and show the engine is right.
2. **One paid tier, billed yearly, priced low at launch (see pricing principle below):** saved plans, the
   bridge view with withdrawal ordering, bad-market scenarios, plan comparisons, PDF export,
   the yearly "still on track" check and rule-change notices. A yearly price matches the yearly
   rule cycle and the way people review pensions.
3. **A free look at the paid view:** a user can build the bridge view once without paying and
   without an account, so they see what they would pay for. Saving, re-checking, comparing and
   exporting are paid.
4. **Later, after the consumer product is good (Phase 7):** a licence for organisations, for
   example employers, unions or pension-education services, that give access to their people.
   The calculations and copy stay the same; the organisation's products are never added.

Rejected permanently: affiliate and referral income, sponsored placements, ads, paid ranking,
selling or sharing data. Changing that needs a new ADR and a fresh compliance review.

**Pricing principle: start cheap, raise later.** Launch at a low yearly price so that paying
is an easy yes, and raise it once the product has proven itself and we know what people value.
Raising a price is easier than recovering from a launch nobody paid for.

- The Phase 2 price test shows three candidate yearly prices: 299, 399 and 599 kr including
  VAT, with 399 kr as the expected launch price (`docs/research/pricing-2026-12.md`). Launch at
  the highest candidate that converts about as well as the cheapest one.
- Founding subscribers (everyone who subscribes in the first year) keep their price for as long
  as they stay subscribed. That rewards early trust, gives the waitlist a reason to convert,
  and lets later price rises apply to new subscribers only.
- The terms of sale must allow price changes with advance notice; the lawyer confirms the
  wording and notice period under Swedish consumer rules.
- At a low price, payment fees are a larger share of each payment. Yearly billing keeps that
  down; monthly billing is offered only if users ask for it.

Prices are set before Phase 5 from the price test on the Phase 2 waitlist (see `roadmap.md`).
The payment provider is chosen in its own ADR in Phase 5, after checking which providers handle
Swedish VAT, card payments with strong customer authentication, and Swish.

## Alternatives considered
- Affiliate and referral income: the most common model and possibly the largest, rejected for
  the conflict of interest above.
- One-off purchase per plan: simple and liked by people who dislike subscriptions, but it does
  not pay for the yearly upkeep of the rules, which is the main ongoing cost. Can be added later
  as a single-year pass if the price test shows demand.
- Monthly subscription only: users plan yearly; monthly billing invites churn after the first
  plan and costs more in payment fees per krona.
- Free with donations: does not reliably cover upkeep.

## Consequences
- Every feature has to be worth paying for on its own merits; nothing earns money by steering.
  This is also a selling point and goes in the marketing: "Vi tjänar pengar på dig som
  användare, aldrig på banker eller fondbolag."
- Calculation runs in the browser (ADR 0004), so the code for paid views ships to the client
  and a determined user can unlock them. That is accepted. The paid value is server-side by
  nature: saved plans across devices, the yearly check, notices and support. Entitlements are
  checked on the server for those; client-side gating is a convenience, not protection.
- Phase 5 needs a company, terms of sale, a privacy policy, VAT handling and a legal review
  before the first payment.
- Measuring conversion without trackers needs a cookieless, aggregate measurement approach
  (its own ADR in Phase 2) plus server-side counts of sign-ups and payments.
