# Product

## One sentence

Frihetsplan shows a person in Sweden when they can stop working and how to get there, using
Swedish pension and tax rules, with every assumption visible.

## Who it is for

People in Sweden, roughly 30 to 60, who save on their own (ISK, KF, funds) on top of their
occupational pension and want to know what their numbers actually allow. Comfortable with a
spreadsheet, not with pension rules. They read RikaTillsammans or r/PrivatEkonomi.

Not for: people wanting stock tips, day traders, or anyone who wants to be told what to buy.

## The questions it answers

1. **When can I stop working?** Given savings, saving rate and spending, the earliest year the
   plan holds, shown as a range.
2. **How do I bridge the gap?** A year-by-year picture: own savings first, then occupational
   pension from its earliest age, then state pension. This "bridge" is the core view.
3. **What does each withdrawal order cost?** The order money comes out in, and the payout
   period chosen for each occupational pension (the scheme decides which periods exist),
   change lifetime tax. Show the orders the user picks or the engine enumerates, sorted by
   lifetime tax, with what separates them. The user chooses; the product does not label one
   "best".
4. **Löneväxling or ISK?** For this salary, this employer top-up and this expected retirement
   income, what each leaves after tax, and under which assumptions the comparison flips.
5. **What if markets are bad right when I stop?** Outcome ranges from historical and simulated
   return sequences, not one average line.
6. **Am I still on track?** A periodic check of the saved plan against updated balances and the
   current year's rules. This is what a subscription pays for. It needs a saved plan, so it
   only exists for users who opt in to storing one.

## What makes it worth paying for

- It is right about Sweden: ISK and KF taxation, the tax on pension income by age, base amounts,
  the pension ages, the occupational schemes. Generic tools assume one pot and a flat tax.
- The rules are dated and sourced. "Updated for the 2027 rules" is a feature.
- Nothing is hidden. A user can open any number and see the rule, the year and the inputs.
- It never asks for a bank login.
- It can show when its rules were last checked against the official sources (ADR 0006).

## How it makes money

Users pay; financial providers never do (ADR 0005).

- **Free, no account:** single-question calculators that people search for (ISK tax this year,
  tax on wages and pension, löneväxling vs ISK, when can I retire). Complete, not demos. They bring people in from search
  and prove the engine.
- **Free look:** build the bridge view once without an account, to see what the paid tier gives.
- **Paid, billed yearly, cheap at launch:** saved plans, the bridge view with withdrawal
  ordering, bad-market scenarios, plan comparisons, PDF export, the yearly "still on track"
  check and rule-change notices. Rules change yearly, so the plan has to be re-checked yearly;
  that is what the subscription pays for.
- **Included in paid, later:** access for the subscriber's own AI assistant through an MCP
  server, so it calculates with our verified figures and does not guess (ADR 0007).
- **Later:** a licence for employers, unions and similar organisations to give their people
  access, with unchanged calculations and no products of theirs added.
- **Never:** affiliate or referral income, sponsored placements, ads, paid ranking, selling data.

Start cheap and raise later; founding subscribers keep their launch price (ADR 0005). How we get
there: a waitlist and price test in Phase 2, payment in Phase 5 (see `roadmap.md`).

## Non-goals

- No recommendations of funds, insurers, banks or products. See `compliance.md`.
- No account aggregation, BankID or scraping of user accounts.
- No stock research, screening or market data. A plan needs return assumptions, not tickers.
- Not a budgeting app.
- Sweden only until the Swedish product is clearly good.
