# Pricing research, December 2026

Read on 2026-12-14. Prices change; re-check before setting the launch price. "Verified" means
the company's own page was read; "unverified" means the price comes from a review site or
search result only.

## Closest comparables

| Product | What it is | Price | Status |
| --- | --- | --- | --- |
| Pensera (pensera.se) | Swedish pension withdrawal calculator, runs in the browser, no login, no commission. The nearest competitor in positioning | Free prototype now. Planned: 149 kr/month, and 499 kr/month for couples. PDF report sold separately, no price shown | Verified |
| ProjectionLab | International DIY financial-independence planner, no Swedish rules | Free tier without saving; Premium 129 USD/year, yearly billing only | Verified |
| Boldin | US retirement planner | Free tier; PlannerPlus 168 USD/year, 14-day trial | Verified |
| Pensionera (pensionera.se) | Swedish licensed advisory firm, needs BankID | Free overview; 135 kr/month with a yearly advisor meeting; 175 kr/month with life insurance. Binding period | Verified |
| Pensionsskolan | Human pension consultations, one-off | 295 kr to 5 895 kr per session incl. VAT | Verified |

## Price anchors for Swedish consumers

| Product | Price | Status |
| --- | --- | --- |
| RikaTillsammans supporter membership (Patreon) | 39 kr/month | Unverified |
| Budget apps (Fast Budget, Buddy and similar) | from about 220 kr/year up to 50 to 99 kr/month | Unverified |
| Free Swedish FIRE calculators | Many exist, all free, none found with a paid tier | Search only |

## Payment cost

Stripe's Swedish price list shows 1.5 % + 1.80 kr for standard EEA cards (search result, not
yet read on Stripe's page; confirm in the Phase 5 payment ADR). On a yearly payment of a few
hundred kronor that is a few kronor. On a monthly payment of a few tens of kronor the fixed
part becomes a noticeable share, which supports yearly billing.

## What this says

- Paid planning tools sit at roughly 1 300 to 1 800 kr per year or more. Human advice costs
  that much per session.
- Simple calculators are free everywhere, so the free tier cannot be the product. Saved plans,
  the bridge view and the yearly check are.
- Consumer finance apps and memberships that Swedes pay for casually sit at roughly 200 to
  500 kr per year.
- Nobody found charges a low yearly price for a real Swedish pension planner. That gap is the
  opening for "decently cheap".

## Conclusion

Launch around 399 kr per year including VAT. That is about a quarter of what the nearest
competitor plans to charge, in the range people already pay for finance apps, and high enough
to signal a maintained product and to leave room for payment fees and VAT. Test 299, 399 and
599 kr on the Phase 2 waitlist. 199 kr was dropped: it is below the budget-app range and would
need about twice the subscribers for the same income without evidence that it converts better.

Open: whether couples pay more (Pensera plans to), pay the same, or share one subscription.

## Sources

- https://www.pensera.se/
- https://projectionlab.com/pricing
- https://help.boldin.com/en/articles/17273227-how-much-does-boldin-cost
- https://www.pensionera.se/sa-fungerar-det and https://www.pensionera.se/om-oss/fragor-och-svar
- https://www.pensionsskolan.se/
- https://www.patreon.com/cw/rikatillsammans/membership
- https://finansvalp.se/spara/basta-ekonomiapparna and https://financer.se/privatekonomi/basta-ekonomiappen/
- https://stripe.com/en-se/pricing
