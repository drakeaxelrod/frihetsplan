# Roadmap

Each phase ends with something a real person can use. Do not start a phase before the previous
one is done by its own definition.

## Phase 0: foundation (done 2026-12-14, CI green on first push)
- Repo scaffold (pnpm workspace, TypeScript strict, Vitest, ESLint, Prettier, CI workflow).
- ADRs for money representation and for computing in the browser.
- The shared building blocks those ADRs define, with tests and no real figures: money and
  rate arithmetic, the `Figure` type and its validator, the trace type.
- Done when: from a clean clone, `pnpm install --frozen-lockfile && pnpm test && pnpm typecheck
  && pnpm lint` passes, and the CI workflow runs exactly those commands. CI itself is confirmed
  on the first push once a GitHub repository exists.

## Phase 1: rules engine, first year (done 2026-12-14, open points in the year READMEs)
- Income year 2027 first. 2026 is added second, to start the yearly regression suite.
- Areas 1 to 3 of `rules-engine.md` (constants, income tax incl. pension income, ISK/KF/AF).
- Scope decisions (Drake, 2026-12-14):
  - Municipal tax rate is typed in by the user. The full table per kommun and församling is
    imported from Skatteverket's open data in Phase 2 (ADR 0006).
  - Begravningsavgift and other charges everyone pays are included, so official examples can
    be reproduced. Kyrkoavgift is an optional rate the user types in.
  - Ordinary accounts (AF): tax on realised gains only. Loss offsetting and the standard
    cost-basis method are left out for now, and the trace says so.
- Every figure sourced; worked-example tests from official material.
- Rule checker, first version (ADR 0006): a scheduled job that compares stored figures with
  the official APIs, watches the cited laws and pages, and opens an issue on any difference.
  Built 2026-12-14 (`tools/check-rules`): prisbasbelopp against SCB, statslåneräntan against
  Riksgälden, amendments to the cited laws, and new "Belopp och procent" pages. Each new kind
  of figure gets a check when it is entered, if a machine-readable source exists.
- Done when: the engine reproduces the official examples, each result carries a trace, and the
  checker runs on schedule.
- Status (2026-12-14): areas 1 to 3 are built for both 2026 and 2027: income tax on wages and
  pension (reproduces Skatteverket's tax table 32 for both years and its grundavdrag tables for
  2026), ISK, kapitalförsäkring and ordinary accounts, and the checker runs on schedule. Open
  points are listed under "Unverified" in each year's README. The one that can change a
  result: the age limit for the higher jobbskatteavdrag in 2027, which affects people born
  1960 who work that year. Re-check when Skatteverket publishes "Belopp och procent 2027".

## Phase 2: first free calculators and a waitlist
- "ISK-skatt i år" and "Skatt på lön och pension" as public pages, Swedish UI, working shown.
  ("Löneväxling eller ISK?" was planned here but needs the rules of area 6; it moved to
  Phase 3.)
- Pages written to be found: one question per page, Swedish search terms, fast on a phone.
- A waitlist for the paid tier: email only, double opt-in, stored in the EU, deletable by the
  user. Signing up shows one of three candidate yearly prices (299, 399 or 599 kr including
  VAT, ADR 0005), to test willingness to pay.
- ADRs: cookieless aggregate measurement (visits, calculator use, sign-ups; no user figures),
  and where waitlist emails are stored.
- Municipal tax picked from a list, imported from Skatteverket's open data (ADR 0006), with
  typing a rate as the fallback.
- Each page shows when the rules were last checked against the official sources.
- Status (2026-12-14): the site and both calculators are built (static export, checked on
  phone and desktop sizes), with the kommun list and the last-checked date. Live at
  frihetsplan.pages.dev (Cloudflare Pages) since 2026-12-15, deployed on purpose with
  `pnpm release:web` and not on every push, not indexed (ADR 0010).
- Decided 2026-12-15 (ADR 0011): no waitlist, no price test before launch and no visitor
  measurement in this phase. The points above about the waitlist and the measurement ADR are
  dropped. The site has a page on personal data, `/integritet/`.
- Done when: a stranger can use the calculators on a phone and see where every number comes
  from. (Originally also: can join the waitlist, and we can see sign-ups per price. Dropped by
  ADR 0011.)

## Phase 3: pensions and the bridge
- Areas 4 to 6 (state pension, occupational pension, löneväxling effects).
- "När kan jag sluta jobba?" with the bridge chart.
- "Löneväxling eller ISK?" as a free calculator.
- The bridge view is the first paid feature: free to build once without an account (ADR 0005),
  saving and re-checking come with Phase 5.
- Done when: Drake's own situation (kept in `private/`, never committed) and three invented
  reference personas give results he can check by hand against the authorities' calculators.
- Before the bridge view: the ADR on projecting years beyond the latest data (done: ADR 0009).
- Started 2026-12-15 while Phase 2's deployment and waitlist wait for the Vercel login: the
  year-by-year projection in `packages/sim` (work, then savings and pensions the user types
  in, taxed every year by the rules engine), and a first "När kan jag sluta jobba?" page with
  the bridge chart and three return assumptions. This is the "free look" of ADR 0005.
- Done 2026-12-15: pension ages per birth year as data (decided for people born up to 1965,
  Pensionsmyndigheten's yearly forecast after that), shown on the page and compared with the
  source by the checker.
- Done 2026-12-15: payout limits from tax law and the ITP 1 and SAF-LO rules, a comparison of
  payout periods, the löneväxling figures, and "Löneväxling eller ISK?" as a page. The
  projection, payout and löneväxling code was reviewed independently and corrected.
- Done 2026-12-15: kapitalförsäkring and an ordinary account in the projection (gains tax on
  what is sold), a chosen order of withdrawal with a comparison of all orders, a yearly fee,
  and a fall in the markets the year the person stops. The last is a first, user-set answer
  to "what if markets are bad right when I stop"; historical sequences and Monte Carlo remain
  Phase 4.
- Done 2026-12-15: payout rules for ITP 2, AKAP-KR and PA 16 (both avdelningar), including
  earliest ages that follow the lowest age for state pension. Their defined-benefit parts
  cannot be computed: the reduction for early payout is set by the administrators' actuarial
  guidelines, which are not published. Users type the amount from their own forecast.
- The multi-account projection was reviewed independently and corrected: the grundnivå
  deduction now works against all capital income and becomes a skattereduktion when unused,
  deposits are in the tax bases, and orders are compared after latent tax.
- Done 2026-12-15: thirteen invented personas checked against Skatteverket's own calculator
  "Räkna ut din skatt" for 2026, matching on every line (wages, pension, both age groups, state
  tax, church fee, ISK, kapitalförsäkring with the skattereduktion). It is part of the scheduled
  checker. The calculator does not cover 2027 until that year begins.
- Done 2026-12-15: losses in ordinary accounts (set against gains, 70 percent of the rest
  deductible, skattereduktion for a deficit), in the rules engine and the projection, and
  checked against Skatteverket's calculator, which now agrees on seventeen personas.
- Done 2026-12-16: couples. The projection covers a household of two (reviewed independently:
  no arithmetic or tax error found; edge cases and tests added), and the page "Hela planen"
  builds a plan for one or two people with several pensions each, in a versioned format that
  can be saved.
- Still to do in this phase: Drake's own situation by hand (kept in `private/`).

## Phase 4: simulation
- Historical sequences and Monte Carlo in `sim`; ranges in the UI.
- Withdrawal-order comparison with lifetime tax.
- Done 2026-12-16: historical sequences with Swedish stock returns 1871 to 2012, shown on
  "Hela planen" (ADR 0012). Monte Carlo is not built, for the reasons in the ADR. The
  withdrawal-order comparison with lifetime tax exists for one person (Phase 3), not yet for
  two.
- Open: confirm with the Riksbank that its open-data terms cover the data file.

## Phase 5: accounts and payment
- Before any code: company formed, prices set from the Phase 2 price test, ADRs for storage
  and encryption of saved plans, authentication, and the payment provider (Swedish VAT, cards
  with strong customer authentication, Swish).
- Saved plans, PDF export, "still on track" check, rule-change notices.
- Subscription: yearly billing (monthly only if users ask), founding-subscriber price kept for
  as long as they stay subscribed, a receipt with VAT, cancel at any time from the
  account page, entitlements checked on the server.
- Terms of sale, privacy policy, and a legal review of copy and scope (see `compliance.md`)
  before taking money.
- Done 2026-12-16 (ADR 0013), tested against a local database and not yet switched on for
  the real project: sign-in by emailed code, saved plans, a comparison of saved plans, the
  same plan under last year's and this year's rules ("still on track"), print or save as pdf,
  download of everything stored, deletion of plans and of the account, and a test of the
  database's access rules (`tools/policy-test`). Not done: payment, emailed rule-change
  notices, terms of sale.
- Done 2026-12-16 (ADR 0014), tested against a local database and a stand-in for Stripe, and
  switched off on the site: three ways to pay (49 kr per month, 399 kr per year as a
  subscription, 399 kr for one year without renewal), checkout and customer page at Stripe,
  access kept in step by Stripe's signed messages, withdrawal inside 14 days from the account
  page, a list of purchases, and a draft of the terms (`/villkor/`).
- Done 2026-12-16: accounts switched on for the real project and the live site; a real sign-in
  by emailed code was tested end to end.
- Done 2026-12-17 (ADR 0015): following a plan with check-ins (`/uppfoljning/`), a pricing
  section, paid parts marked on the plan page, and a restyle to the standard of the products
  Drake pointed to. The list of what is not built yet is in the ADR.
- Done 2026-12-17 (ADR 0016): the UI/UX audit and the subscription strategy that Drake handed
  over are in `docs/research/`; the result, the form, the tracking page, pricing and
  navigation were reworked after them, and the paid tier is named Plus. What was left out is
  listed in the ADR.
- Done 2026-12-17: what ADR 0016 had left out and could be built without Drake: the audit's
  remaining points, milestones, stress tests, one-off amounts in the engine, import of several
  check-ins, and reminders by email including the notice before a yearly renewal (ADR 0017,
  switched off until its secrets are set and it has been tried for real). The usability test
  is planned in `docs/usability-test.md` and not yet run.
- Done 2026-12-17 (ADR 0018): accounts with a password: create account, confirm the address
  by code, sign in, forgotten password, change password and address. Sign-in through Google is
  built and switched off until its client exists.
- Done 2026-12-21 (ADR 0020, ADR 0021): the site is on frihetsplan.se, with mail addresses
  that forward, sign-in mail sent from the domain, and a contact form. Two more ways to run a
  plan through history.
- Done 2026-12-21: a report per check-in that can be printed, and a calculator for working
  less (pay after tax, pension rights and the employer's premium for a year at full time and
  at a lower share). What a pension would be per month is not computed; the reasons are in
  `docs/research/pension-earning-rules-2026-12.md`.
- Still to do before taking money: the enskild firma and a Stripe account; the function
  secrets and the real project's address and key; switching on the reminders and seeing the notice
  before a yearly renewal arrive (ADR 0017; the yearly subscription stays off until then); a first run against
  Stripe's test mode; the lawyer's review of `/villkor/`, `/integritet/` and the copy; the
  seller's registered details on the terms page; the paid Supabase plan or a stated decision
  to stay on the free one.
- Done when: a stranger can pay, gets the paid features at once, can cancel and delete their
  account and data themselves, and a refund can be issued.

- 2026-12-22: payment ran end to end against Stripe's sandbox (ADR 0014), and the same day
  it was decided to sell nothing: everything is free with an account, payment stays built and
  off, and the site is open to search engines (ADR 0022).

## Phase 6: AI access for subscribers
- A remote MCP server that exposes the engine to the subscriber's own AI assistant: calculate,
  cite sources, list rule changes; never recommend (ADR 0007).
- Before launch: the lawyer reviews the tool descriptions and result texts.
- Done when: a subscriber can connect it to an assistant, ask a question about their own
  figures and get the same numbers, sources and disclaimer as on the website.

## Phase 7: organisations (only after the consumer product is good)
- A licence for employers, unions and similar organisations: access codes or invoiced seats,
  no change to calculations or copy, none of their products added (ADR 0005).
- Done when: one organisation pays and its people use the product without us handling their
  figures any differently from other users.

## Decided for later phases (Drake, 2026-12-14; revisit when the phase starts)
- Occupational schemes are researched in this order: ITP1, then SAF-LO, then the others.
- Projections are shown in today's money by default, with nominal amounts available. The
  method goes in the Phase 3 ADR on projected years.
- Reference personas are chosen at the start of Phase 3.
- One purchase covers a household (two people). A single year without renewal is offered
  from the start, next to the subscriptions (changed 2026-12-16, ADR 0014).

## Open questions
- Domain and company form (needed before Phase 5).
