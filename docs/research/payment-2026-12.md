# Payment provider and consumer rules, December 2026

Read on 2026-12-16 by a research agent that opened each provider's and authority's pages.
Fees and terms change; re-check before the payment ADR is accepted. Fees below are for one
yearly card payment of 399 kr from a Swedish card.

## Providers
| | Stripe (own seller) | Stripe Managed Payments | Paddle | Polar |
| --- | --- | --- | --- | --- |
| Sole trader in Sweden | Yes | By eligibility review | Yes | Not verified |
| Fee on 399 kr | about 10.60 kr (2.7 %) | about 24.50 kr (6.2 %) | about 25.20 kr (6.3 %) | about 31.20 kr (7.8 %) |
| Seller towards the consumer | Frihetsplan | Stripe | Paddle (UK) | Polar (US) |
| VAT handled by | Frihetsplan | Stripe | Paddle | Polar |
| Hosted checkout and customer portal | Yes | Yes | Yes | Yes |
| Webhooks for subscription status | Yes | Yes | Not checked | Yes |

- Lemon Squeezy takes no new sign-ups and shuts down on 2027-03-31.
- Swish cannot be used for subscriptions with any of them. Stripe supports Swish for one-off
  Checkout payments only (1 % + 3 kr, at most 7 kr).
- Stripe's formula: 1.5 % + 1.80 kr for standard EEA cards, plus 0.7 % for Billing. Stripe Tax
  (0.5 %) is not needed for sales in Sweden only.

## VAT
Skatteverket: a business in Sweden is exempt from VAT if turnover excluding VAT is at most
120 000 kr in the calendar year and was not above it in either of the two years before
(raised from 80 000 kr on 2025-01-01). About 300 subscribers at 399 kr. Invoices then state
that the sale is exempt. A merchant of record charges 25 % VAT regardless. Not verified:
whether buying Stripe's services from Ireland forces a VAT registration; ask Skatteverket.
https://www.skatteverket.se/foretag/moms/momsregistrering/ivissafallbehoverduinteregistreradittforetagformoms.4.3152d9ac158968eb8fd1efe.html

## Consumer rules (Konsumentverket, distansavtalslagen 2005:59)
- 14 days' ångerrätt. For a paid digital service it ends only when the service is fully
  performed with the consumer's express agreement, which a yearly subscription is not within
  14 days. If the consumer asked for an immediate start, a proportional share can be charged
  on withdrawal (2 kap. 15 §). The request must be an active choice, not a pre-ticked box.
- Contracts concluded online from 2026-06-19 need a withdrawal function on the site, easy to
  find for the whole period (2 kap. 10 a §, SFS 2026:246).
- Automatic renewal (lag 2014:1449): a written reminder at least one month before the last day
  to cancel, otherwise the consumer can end the contract at once.
- https://www.konsumentverket.se/varor-och-tjanster/digitala-tjanster-och-digitalt-innehall/
- https://www.konsumentverket.se/marknadsratt-foretag/informationskrav-vid-distansavtal-regler-for-foretag/
- https://konsumentverket.se/en/articles/automatic-contract-extension

## Data location
Stripe's Irish entities are the contracting party for EEA users; transfers to the US occur.
Paddle is a UK entity, Polar a US entity.

## Variant worth weighing
Sell one year as a one-off payment with no automatic renewal. That allows Swish, avoids the
Billing fee and the renewal-reminder rule, and nobody is charged without acting. The cost is
that every renewal needs the customer to pay again.

## To start an enskild firma
See `docs/research/enskild-firma-2026-12.md` (2026-12-22).
