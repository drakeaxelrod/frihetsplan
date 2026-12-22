# 0021: More ways to run a plan through history

- Status: accepted
- Date: 2026-12-21
- Changes: 0012 ("No Monte Carlo for now … Revisit if users ask for it")

## Context
ADR 0012 runs a plan once for every stretch of history as long as the plan, and nothing
else: random draws were left out as apparent precision. It said to revisit if users ask.
On 2026-12-21 Drake asked for what firefakta.se does: historical backtests, a circular
backtest and block bootstrapping. There is also a plain weakness in the first method: a plan
of 50 years has few complete periods in 142 years of data, they overlap heavily, and the
last decades of the data never get to be the start of a run.

## Decision
The user chooses how the runs are put together (`historikmetod` in the plan):

- **Historical periods, as they were** (the default, unchanged).
- **Every year as a start year**, continuing from the first year of the data when the last
  is reached. Every year counts equally often. A run that passes the join is a sequence
  that never happened, and the page says so.
- **Random blocks of ten years** drawn from the data, 300 runs. Inside a block the years
  follow each other as they did, so a crash keeps its recovery; the order of the blocks is
  invented. Each run has its own generator, started from a fixed value and the run's number:
  the same plan always gives the same runs, and a longer plan only adds years to them (the
  first version reshuffled every run when the plan grew by a year, which the review caught as
  a jump of 17 runs out of 300 from nothing).

What does not change: one data series (Swedish stocks, real, 1871 to 2012), the user states
the share in stocks, the result is "N of M runs" with the band and the lines, and it is never
called a probability. For the block method the page says what the share means: how the plan
does when Swedish market history is reshuffled in this way.

The block length and the number of runs are model choices of ours
(`BLOCKLANGD`, `ANTAL_BLOCKFORLOPP` in `packages/sim/src/historik.ts`), not figures from a
source, and are stated on the page.

## Not done, from firefakta.se
- **Other indices** (S&P 500, MSCI World, SIXRX). Each needs a series we may publish
  calculations from; the one we have is from the Riksbank's historical statistics.
- **A dynamic withdrawal rule** (spending that follows the portfolio between a floor and a
  ceiling). The projection has one level of spending for the whole plan; this is a change to
  the core of it.
- **Withdrawals spread equally or in proportion over accounts.** The projection uses an
  order. The Uttag section compares orders.
- **Pension capital as accounts** (tjänstepension, PPM). The plan takes pensions as monthly
  amounts from an age, from the user's own forecast.
- **Normal-distribution Monte Carlo.** Still no: it needs a mean and a volatility that would
  be our numbers.

## Alternatives considered
- **Keep only historical periods.** Honest, but thin for long plans, and it was asked for.
- **A "smart" block method** with varying block length. More to explain for little gain at
  this data size.
- **A random start value per visit.** The result would change on every reload, which reads as
  noise in a tool that shows its working.

## What the independent review measured
- The unchanged method gives byte-identical results to before.
- With 300 runs the share that holds moves about five percentage points with the start
  value (23 % to 33 % over twenty start values for one test plan). The page says so next to
  the figure. More runs would narrow it at the cost of time in the browser.
- The method matters far more than the draws: the same test plan held in 3 of 90 historical
  periods, 36 of 142 circular runs and 73 of 300 block runs, because runs that pass the join
  get the strong years after 1980 early. The form says that the share can become a very
  different one.
- About 0.4 s for 300 projections of a 53-year plan on a desktop. It is worked out after the
  result is on the page.

## Consequences
- Three hundred projections run in the browser when the block method is chosen. It is part
  of Plus and is worked out once per change of the plan.
- The share of runs that hold will differ between the three methods for the same plan. The
  page names the method in the headline so that two figures are not read as one.
