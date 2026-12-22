# 0022: Everything is free

- Status: accepted
- Date: 2026-12-22
- Replaces the revenue decision in ADR 0005 for as long as it stands; ADR 0014 (payment) and
  ADR 0015 (the account is for following a plan) describe code that stays.

## Context
On 2026-12-22 the last steps before taking payment were worked through: what registering a
firm involves, and the payment functions run against Stripe's sandbox, where they worked
(ADR 0014). The same day's reading showed what charging would mean and what it would bring:

- Selling as a sole trader makes the owner the seller in person, with the duties of a seller
  towards consumers (`docs/research/enskild-firma-2026-12.md`, `docs/compliance.md`).
- r/firesweden, the most obvious audience, showed no willingness to pay for a tool and some
  against it; at least six free Swedish FIRE simulators appeared in thirteen months, one of
  them broader than Frihetsplan; the moderators allow no advertising of products
  (`docs/research/reddit-firesweden-demand-2026-12.md`).
- The expected income was a few subscriptions a year.

## Decision
- **Nothing is sold.** Every calculator, the whole plan and everything an account gives
  (saved plans, tracking, the report, withdrawals, runs through history) is free.
- **Nothing about prices or buying is on the website.** The pricing section, the offer cards,
  the purchase and withdrawal buttons and the terms of sale are removed. The terms page
  describes a free service.
- **The payment code is removed** together with the accounts it depended on (ADR 0023).
- **No ads and no money from providers**, as before (ADR 0005). The site has no income from sales. Voluntary
  contributions were added later as a plain link (ADR 0024).
- **The site is open to search engines**: the `noindex` header and tag are removed, and there
  is a sitemap.
- **No firm and no payment provider are needed.** The Stripe account used for the test is
  closed.

## Consequences
- The site is a personal project run by a named person, and says so on Om and in Villkor.
  No sale means no contract of sale; the disclaimers about information and advice stay.
- Costs have to stay inside the free plan of the web host.
