# Selling through a merchant of record, without being the seller

Read 2026-12-22. The providers' own documentation and terms, and Skatteverket's pages and the
law texts on riksdagen.se. Skatteverket's Rättslig vägledning could not be reached. This is
what the sources say, not tax or legal advice.

## It does not remove the firma
- Skatteverket: "Kravet på vinstsyfte är det som i första hand avgränsar näringsverksamhet
  från hobbyverksamhet." A subscription sold to earn money has that aim. No page gives an
  example about websites or subscriptions either way.
  https://www.skatteverket.se/foretag/drivaforetag/startaochregistrera/vadarnaringsverksamhet.4.6efe6285127ab4f1d25800025792.html
- Whoever runs a business keeps books: "Du måste bokföra alla affärshändelser i ditt företag."
  Every provider says the seller is responsible for tax on what is paid out.
- The seller's customer becomes the provider, a foreign company. A sale of services to a
  business in another EU country needs a VAT registration and a periodisk sammanställning each
  quarter. To a business outside the EU: no Swedish VAT, reported in field 40; a periodisk
  sammanställning is not mentioned. Whether the 120 000 kr exemption changes any of this could
  not be verified.
  https://www.skatteverket.se/foretag/moms/saljavarorochtjanster/forsaljningtillandraeulander/saljatjanstertillandraeulander.4.76a43be412206334b89800010696.html
  https://www.skatteverket.se/foretag/moms/saljavarorochtjanster/forsaljningtilllanderutanforeu/saljatjanstertilllanderutanforeu.4.361dc8c15312eff6fd3726e.html

## The providers
| | Stripe Managed Payments | Paddle | Polar |
| --- | --- | --- | --- |
| Seller to the customer | Sold through Link, LLC; Stripe's terms say it "is not the seller of record", only the supplier for indirect tax | Paddle.com Market Limited (England and Wales), a reseller | Polar Software, Inc. (USA) |
| A private person in Sweden | Not found; the terms ask for the seller's VAT number | Yes: business verification "is not required for individuals or sole traders"; an identity document and a proof of address | Probably; not confirmed for Sweden |
| Left of 399 kr (319,20 kr before VAT) | about 295 to 297 kr | about 285 to 299 kr less 50 cents, after a 3 % exchange margin | about 293 kr less 50 cents, less payout fees |
| Paid out in SEK | Yes, from 20 kr | Yes, monthly, above about 100 EUR | Yes, from a balance in USD |
| What its rules say about finance | Restricted: "Investment and brokerage services… Other financial services" | Prohibited: "Investment or financial advice" and regulated financial products | Prohibited: "financial advice content or services related to tax guidance, wealth management" |

Lemon Squeezy takes no new sellers and closes on 2027-03-31.

No provider says whether a calculator that gives information and no advice is allowed. Polar's
wording names tax guidance and wealth management, which is the nearest to what Frihetsplan
does. Paddle reviews the site before it goes live and asks for pricing, terms, a refund policy,
a privacy policy and the seller's legal name in the terms, and that the site says Paddle is
the reseller.

Sources: https://docs.stripe.com/payments/managed-payments ,
https://stripe.com/legal/managed-payments , https://www.paddle.com/legal/terms ,
https://www.paddle.com/help/start/account-verification/what-is-business-verification ,
https://www.paddle.com/help/start/intro-to-paddle/what-am-i-not-allowed-to-sell-on-paddle ,
https://www.paddle.com/pricing , https://polar.sh/docs/merchant-of-record/acceptable-use ,
https://polar.sh/docs/merchant-of-record/fees , https://www.lemonsqueezy.com/

## What it would take, with Paddle
1. Ask Paddle in writing whether a tax and pension calculator that gives no advice is accepted.
2. Register with Skatteverket all the same (FA-skatt; free), and ask how a sale to a company
   in the United Kingdom is reported by a firm under the 120 000 kr limit.
3. Open the Paddle account and pass the identity and site reviews.
4. Replace the Stripe functions (ADR 0014) with Paddle's checkout, signed webhooks and buyer
   portal, and rewrite the terms and the privacy page: Paddle is the seller and handles the
   withdrawal, the receipts and the refunds.
5. Keep books from Paddle's self-billed invoices.
