# 0012: Bad markets are shown with historical sequences of Swedish stock returns

- Status: accepted; extended by 0021 (two more ways to put the runs together)
- Date: 2026-12-16

## Context
Phase 4 asks what happens to a plan when markets are bad, as a range and not a single number
(non-negotiable 5). The two usual methods are replaying history and Monte Carlo simulation.
Any market data built into the product must be sourced and legally usable in a paid product.
`docs/research/market-history-2026-12.md` lists what was found: the Riksbank's Historical
Monetary Statistics (Waldenström) is the only long series with terms that allow reuse; the
better-known databases are non-commercial or need a licence.

## Decision
- The plan is run once for every stretch of history as long as the plan, using yearly real
  total returns on Swedish stocks 1871 to 2012 (`packages/sim/data/aktieavkastning.ts`,
  computed from Table II.A6.2 and checked in tests against the averages and single years
  stated in the source).
- The user states the share of the savings in stocks; the rest gets a fixed real return the
  user also states. The product does not suggest a mix.
- Only stretches wholly inside the data are used. The result is "in N of M periods the money
  lasted", the years where it did not, and the 10th, 50th and 90th percentile of the savings
  per year. It is never called a probability: the periods overlap.
- The page states the limits next to the result: Swedish stocks only, ends in 2012, the past
  does not predict the future.
- No Monte Carlo for now. Random draws from the same 142 years would add apparent precision
  without adding information, and need a seeded generator, a Web Worker and an explanation of
  the model. Revisit if users ask for it or a second data series is added.
- The projection takes an optional return per year (`realAvkastningPerAr`), which is also
  what any later simulation would use.

## Alternatives considered
- Monte Carlo with a normal distribution: needs an assumed mean and volatility, which would be
  our numbers rather than a source's.
- Licensed global index data (MSCI, SIX): closer to what people hold, but costs money and
  cannot be shown without a licence.
- Wrapping the series around so every start year gives a run: more runs, but they are
  sequences that never happened.

## Consequences
- Before launch, ask the Riksbank (registratorn@riksbank.se) to confirm that the open-data
  terms cover this file, since the chapter has a named author and a co-publisher.
- A long plan has few runs (a 70-year plan has 73) and Swedish history includes neutrality in
  two world wars; the result is likely kinder than a global series would be. The page says the
  data is for one country.
- Years after 2012 are missing until a reusable update exists.
