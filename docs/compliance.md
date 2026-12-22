# Compliance and trust

This is guidance for building, not legal advice. Before charging money, have a Swedish lawyer
review the product and the copy.

## Information, not advice

Investment advice is a regulated activity in Sweden under Finansinspektionen. The product stays
on the information side:

- It calculates and explains using the user's own numbers and the published rules.
- It compares scenarios the user defines and shows what each costs.
- It does not recommend a fund, insurer, bank, account provider or any product, by name or by
  ranking.
- It does not say "you should". Copy says what a choice leads to, under which assumptions.
- Return assumptions are inputs the user can change, with a neutral default that is explained
  and sourced. No forecasts presented as facts.
- The default return in projections is the real return behind the Swedish standard for pension
  forecasts, named with its source next to the field. The lower and higher alternatives are our
  own spread and are labelled as such (`apps/web/lib/assumptions.ts`).
- Comparisons may be sorted by an outcome the user can see (for example lifetime tax). They are
  never labelled "best", "recommended" or "smartest".

If a feature needs a personal recommendation to be useful, it is out of scope. Raise it instead
of building it.

## Revenue and independence

Money comes from users and, later, organisations that pay for their people (ADR 0005). Never
from banks, brokers, fund companies, insurers or anyone else who sells financial products:

- No affiliate links, referral fees, sponsored placements, paid ranking or ads.
- No user data sold or shared, in any form, including aggregated lists for marketing.
- An organisation licence never changes calculations or copy and never adds the
  organisation's products.
- Say this openly on the site; it is part of why users can trust the numbers.

## Nothing is sold

Since ADR 0022 the site sells nothing, so the rules on selling to consumers do not apply. The
terms (`apps/web/app/villkor/page.tsx`) say what the free service is and is not: a calculation
tool giving estimates from the user's own figures and shown assumptions, not advice under
lagen (2003:862) om finansiell rådgivning till konsumenter; a projection is not a promise; a
result is no more right than the figures typed in; the service is provided as it is. Written
without a lawyer. Copy still follows the same rules: no "du bör", no promises about outcomes,
no claims beyond what is tested.

If selling is ever taken up again, it needs a company, terms of sale reviewed by a lawyer, and
an answer to the question of what a paying consumer can claim when a calculation is wrong.

## AI access

Subscribers may connect the engine to their own AI assistant (ADR 0007, proposed). The
boundary is the same as on the website: our tools return calculations, sources and the
disclaimer, never a recommendation or a ranking. Connecting is opt-in and means the user's
figures reach our server for the calculation; they are not stored or logged. We do not run a
chat assistant of our own. The lawyer reviews this before launch.

## Disclaimers

Every result page states, in Swedish and in plain words: these are calculations based on your
inputs and current rules, not advice; rules change; check with the authority or an adviser
before a decision that is hard to undo (for example starting a pension payout).

## Personal data (GDPR)

- Financial situation, income and pension data are sensitive in practice. Collect the minimum.
- Everything is computed in the browser, and nothing a user types is sent anywhere. Saved
  plans stay in the browser's own storage (ADR 0023): the site stores no personal data.
- No BankID, no account aggregation, no scraping.
- No third-party analytics or trackers without an ADR and a clear need. Prefer privacy-friendly,
  cookieless measurement if any.
- Users can export and delete everything.
- User figures never go into URLs that reach a server (query strings end up in logs). A
  shareable calculator state goes in the URL fragment (`#...`), which the browser does not send.
- User figures never go into logs, error reports or analytics events.
- There are no accounts. Bringing them back means deciding and documenting what is stored,
  where and for how long, first.

## Accuracy claims

Only claim what is tested. "Uses the <year> rules from Skatteverket and Pensionsmyndigheten" is
fine when true. Never claim results are guaranteed or exact.
