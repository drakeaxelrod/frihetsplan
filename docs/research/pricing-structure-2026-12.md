# How to present the prices, December 2026

Read on 2026-12-16 by a research agent. Most benchmarks are from mobile apps or
business-to-business software; nothing found is specific to Swedish consumer web products.
"Weak" means vendor opinion or case studies only.

| Question | What the evidence says | Strength |
| --- | --- | --- |
| Do yearly subscribers stay longer? | RevenueCat 2025 (consumer apps): 33.9 % of yearly against 13.8 % of monthly subscribers are still active after twelve months | Strong for apps |
| How big a discount for the year? | Recurly (1 000+ companies, 2018): most common is 16.7 %, medians 10 to 30 %. No study links discount size to uptake | Weak |
| Highlight or pre-select the year? | Only vendor claims. EU rules ban pre-ticked options that add payments; Finland's consumer authority lists "a pre-selected, more expensive subscription" as a problem | Law clear enough, effect weak |
| Two or three options? | Choice-overload meta-analysis (Scheibehenne 2010): pooled effect near zero. Decoy effects do not replicate reliably | Moderate |
| Trial or not? | First Page Sage (86 companies, mostly B2B): trial without card about 1.5 % of visitors pay, trial with card about 1.2 %, freemium about 0.35 % | Moderate, wrong segment |
| Money-back guarantee | Mixed case studies | Weak |
| Local payment methods | Stripe's own experiment: one relevant method beyond cards gave +7.4 % conversion on average. Riksbank 2026: 91 % used Swish in the past month | Moderate; nothing Swish-specific |
| Price endings | Meta-analysis (Troll 2023): just-below prices have a small positive effect | Moderate |

## Used in ADR 0014
- Two cards (month, year); the yearly card has a required, un-preselected choice between a
  single year (card or Swish) and a yearly subscription (card).
- 49 kr per month against 399 kr per year (the year is 32 % cheaper). Alternative: 59 kr.
- No trial; "ångra inom 14 dagar och få pengarna tillbaka" stated plainly.
- 399, with the yearly total shown before the per-month equivalent.
- No founding-price countdown.

## Stripe facts checked in its documentation
- Card and Swish together in one Checkout for a single payment in kronor: yes. Swish is not
  available for subscriptions or in the customer portal, and its activation is reviewed.
- A required consent checkbox with our own text: yes, one checkbox, up to 1 200 characters.
- Customer portal: cancel now or at the period's end, download invoices, Swedish.
- Refund: `POST /v1/refunds` with the payment; cancelling a subscription never refunds by
  itself; Stripe keeps its fee.
- Renewal reminder emails exist; whether 30 days ahead can be chosen was not confirmed.

## To watch after launch (all from Stripe, no tracking on the site)
Checkouts started against completed per offer; card against Swish; refunds inside 14 days per
offer; how long monthly subscribers stay; yearly renewals and repeat purchases of a single
year.
