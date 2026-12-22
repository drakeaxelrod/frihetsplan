# Starting an enskild firma for Frihetsplan

Read 2026-12-22 by the rules-researcher, from Skatteverket, the law texts on riksdagen.se,
Konsumentverket, SCB and Stripe's documentation. Not read: bolagsverket.se (it answered with a
captcha), the article pages on verksamt.se (only a webinar Q&A from 2025-10-21 could be read)
and Skatteverket's Rättslig vägledning. This is what the sources say, not legal or tax advice;
the open questions at the end are for Skatteverket and the lawyer.

## The registration
- Done by the owner at verksamt.se, signed with e-legitimation. One application covers
  F-skatt, VAT and, if ever needed, employer registration. It costs nothing at Skatteverket
  ("Allt är kostnadsfritt") and can take up to six weeks.
  https://www.skatteverket.se/foretag/drivaforetag/startaochregistrera/fordigsomvillstartaforetag.4.6e8a1495181dad540842251.html
- With an employment beside it: apply for FA-skatt. The employer goes on paying tax on the
  wage; the owner pays preliminary tax and egenavgifter on the firm's surplus.
  https://www.skatteverket.se/foretag/drivaforetag/startaochregistrera/fochfaskatt.4.58d555751259e4d661680006355.html
- The form asks for a short description of the activity, one or more five-digit SNI codes
  and the expected surplus, which sets the monthly preliminary tax. The surplus is stated
  after a standard deduction for egenavgifter. It can be changed later with a new preliminär
  inkomstdeklaration.
- The firm's name is the owner's name. Registering another name with Bolagsverket is
  optional unless an årsredovisning is required; the fee in the ordinance is 1 800 kr
  electronically (handelsregisterförordningen 12 §, through SFS 2025:355). Not confirmed on
  Bolagsverket's own page.
- Side business: Skatteverket does not regulate it. Verksamt's Q&A says to talk to the
  employer, since an agreement or a notice of bisyssla may be needed.

## SNI codes (SNI 2025)
SCB does not say which code fits a web calculator sold by subscription. Candidates:
- 58.290 Utgivning av annan programvara. Includes "finansteknikprogramvara"; excludes online
  provision "ej i samband med utgivning". https://snisok.scb.se/58290
- 60.390 Annan distribution av medieinnehåll. Includes "tillhandahållande online av
  programvara, utan samband med utgivning". https://snisok.scb.se/60390
- 62.100 Dataprogrammering: development for others, not sale of one's own software.

## VAT
- Exempt while turnover is at most 120 000 kr in the calendar year and was not above it in
  either of the two years before. The receipt must then say that the sale is exempt from VAT.
  Registering anyway is allowed.
  https://www.skatteverket.se/foretag/moms/momsregistrering/ivissafallbehoverduinteregistreradittforetagformoms.4.3152d9ac158968eb8fd1efe.html
- Skatteverket also says a business must be VAT-registered if it buys services from another
  EU country, "oavsett om du driver momspliktig verksamhet eller inte", and reports them in
  field 21 of the VAT return with no right to deduct when its own sales are exempt.
  https://www.skatteverket.se/foretag/moms/kopavarorochtjanster/inkopfranandraeulander/kopatjansterfranandraeulander.4.361dc8c15312eff6fd1d011.html
- Frihetsplan buys from Stripe (Ireland), Brevo (France), Supabase and Cloudflare. So the
  exemption on sales may not spare the firm a VAT registration. Not verified: whether such a
  registration leaves the exemption on sales in place, and whether Stripe's fees count as
  VAT-free "betalningsförmedling".

## Bookkeeping and tax
- Bokföringsskyldig from the day the activity starts (bokföringslagen 2 kap. 6 §). A
  förenklat årsbokslut is enough below three million kronor in turnover. Records are kept
  for seven years. The result is declared on the NE-bilaga.
- A separate bank account is recommended by Skatteverket, not required by law.
- Egenavgifter are 28,97 % of the surplus for income years 2025 and 2026 (2027 not shown on
  the page), with a reduction when the surplus is above 40 000 kr.
  https://www.skatteverket.se/foretag/drivaforetag/foretagsformer/enskildnaringsverksamhet/egenavgifterochsarskildloneskatt.4.361dc8c15312eff6fd1f678.html

## What the site has to show
- E-handelslagen 8 §: name, address, e-mail and "i förekommande fall" organisationsnummer and
  VAT number. Distansavtalslagen 2 kap. 2 §: name, organisationsnummer, telephone number,
  address, e-mail, the price with taxes and, for a subscription, the cost per billing period
  and per month, the right of withdrawal and how to cancel.
- For an enskild firma the organisationsnummer is the owner's personnummer, and Skatteverket
  says it goes on invoices and receipts. No source was found that says whether it must be on
  the website, and none that offers a way around it. A VAT number contains it too.
- Stripe's website checklist asks for a description of what is sold, the currency, customer
  service contact details that are more than a form, the refund and cancellation terms, a
  privacy policy and a business address. https://docs.stripe.com/get-started/checklist/website

## Stripe
For Sweden and an individual, Stripe's requirements listing has: name, date of birth,
nationality, address, e-mail, telephone, a bank account, the site's address, a description of
the product and a support telephone number. The personnummer is described as optional and
improving verification. If automatic verification fails: an identity document and a proof of
address from the last six months.

## Open questions
1. To Skatteverket: with sales under 120 000 kr and purchases of services from EU companies,
   which registration is needed, does the exemption on sales remain, and are a payment
   provider's fees VAT-free?
2. To the lawyer: does an enskild firma have to publish the personnummer on the website, and
   is a telephone number required there?

## Added 2026-12-22: the VAT question, from Rättslig vägledning

Read in a browser, edition 2026.14, "Undantag från skatteplikt i Sverige för företag som har
säte i Sverige": https://www4.skatteverket.se/rattsligvagledning/edition/2026.14/411638.html

- Not registered and under 120 000 kr: "Undantaget gäller då automatiskt från den tidpunkt då
  verksamheten startar."
- The exemption covers only the firm's own sales. A firm that uses it "kan vara skyldigt att
  redovisa utgående skatt vid inköp på grund av omvänd betalningsskyldighet. Det gäller t.ex.
  vid inköp av s.k. huvudregeltjänster från en säljare i ett annat land". It can then have to
  be registered "för att deklarera mervärdesskatt på sådana transaktioner som inte omfattas av
  undantaget" (SFL 7 kap. 1 § första stycket 3).
- "Den som är registrerad för mervärdesskatt måste ansöka och få ett särskilt beslut från
  Skatteverket för att omfattas av undantaget från skatteplikt."
- For Frihetsplan: nothing to report while Supabase, Cloudflare and Brevo are on free plans.
  The first paid service from a foreign seller, the domain renewal included, is such a
  purchase. Whether Stripe's fees are VAT-free payment services is still not verified.

## Added 2026-12-22: enskild firma against a privat aktiebolag

Law text on riksdagen.se, Skatteverket, IMY and Konsumentverket. Bolagsverket's own pages
could not be read.

| | Enskild firma | Privat aktiebolag |
| --- | --- | --- |
| Liability | The owner "driver och ansvarar för företaget" (Skatteverket) | "har aktieägarna inte något personligt betalningsansvar" (ABL 1 kap. 3 §). The board can still become liable for unpaid tax (SFL 59 kap. 13 §), for going on after the capital is used up (ABL 25 kap. 18 §) and for a late årsredovisning (ÅRL 8 kap. 12 §) |
| Number | The owner's personnummer; IMY counts it as personal data | Its own organisationsnummer |
| To start | Free at Skatteverket | 25 000 kr in share capital (ABL 1 kap. 5 §), 2 400 kr to register electronically, and a suppleant beside a single board member (ABL 8 kap. 3 §) |
| Each year | Bookkeeping, NE-bilaga | Bookkeeping, an årsredovisning to Bolagsverket (7 500 kr if late), a declaration of its own, pay through an employer registration |
| On file | | Each board member's name, personnummer and postal address are filed with Bolagsverket; what of that is shown to the public was not verified |

- The website has to show name, address and e-mail whatever the form (e-handelslagen 8 §), and
  before a contract the organisationsnummer and a telephone number (distansavtalslagen 2 kap.
  2 §). No authority was found saying whether an enskild firma must publish the personnummer
  on the site.
- A consumer who buys does not have to be given an invoice in most cases; a simplified one
  identifies the seller by VAT number, personnummer or organisationsnummer (Skatteverket,
  "Momslagens regler om fakturering").
- An enskild firma can be moved into an aktiebolag later, normally without tax on the move
  when the whole business goes over.
  https://www.skatteverket.se/foretag/drivaforetag/andraochombilda/ombildaenskildnaringsverksamhettillaktiebolag.4.70ac421612e2a997f85800085368.html
