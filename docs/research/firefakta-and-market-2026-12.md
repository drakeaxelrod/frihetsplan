# firefakta.se and other Swedish FIRE tools, read 2026-12-21

Drake asked for the functionality of firefakta.se and for what r/firesweden asks of FIRE
tools. Reddit could not be read from here (it refuses automated access, and web search
returned no threads from the subreddit), so the second half is what search showed of other
Swedish tools, not the community's own words. The thread
`reddit.com/r/firesweden/comments/1u283ge/fire_calculators/` is unread.

## firefakta.se (opened in a browser on 2026-12-21)
A single-page simulator, "En FIRE-simulator för Sverige": "Simulera sekvensrisk, svenska
skatter och inflation med 150 år av riktig marknadshistorik."

| What it has | Frihetsplan |
| --- | --- |
| Four kinds of run: historical backtest, circular historical backtest, free block bootstrapping, smart block bootstrapping | The first three since ADR 0021. One data series, Swedish stocks 1871 to 2012 |
| Index per account: S&P 500, SIXRX, MSCI World | No: needs data we may use |
| Accounts with a type each: aktie- och fondkonto, ISK, tjänstepension, PPM, tax-free; statslåneränta and tax-free amount typed by the user | ISK, kapitalförsäkring and ordinary account, taxed by the rules engine from sourced figures; pensions as monthly amounts |
| Fees as a fixed amount or a percentage | A percentage |
| Withdrawal: fixed inflation-adjusted, or Vanguard's dynamic spending | Fixed, in today's money |
| Order of withdrawals: a given order, equal, or proportional | A given order, and a comparison of every order with its tax |
| Events: extra withdrawal, income, deposit, realising gains | Money in and money out in a given year |
| Settings saved locally in the browser | A draft per tab; saved plans with an account |
| Disclaimer: "underhållnings- och utbildningssyfte" | Information, not advice (`docs/compliance.md`) |

What it does not have, as far as the page shows: working years and a wage, income tax,
pension ages and agreements, the earliest year to stop, following a plan over time, or the
working behind each figure. It starts where the wage has stopped.

## Other tools that search turned up
Not verified beyond what the search summaries said; listed so that they can be looked at.

- **SlutaJobbaKollen** (slutajobbakollen.se): says it runs Monte Carlo with historical
  scenarios and a stress test for sequence risk, and computes "bryggkapital" between the
  last working day, tjänstepension from 55 and allmän pension. The closest in aim.
- **Aifin** (aifin.se), "FIRE & Pensionsplaneraren": Monte Carlo with constant volatility
  and inflation.
- **Kalkylverket, Sparkalkylator, Finanshubben, Miniräknare, Velja, Sparkapitalet,
  Maclaine**: FIRE calculators of the simple kind (a FIRE number, the 4 % rule, sometimes an
  ISK tax switch). Several say outright that they leave out tax, pensions or sequence risk.
- None of the summaries mentioned comparing the order in which accounts are emptied.

## The Reddit thread
Read on 2026-12-21: `docs/research/reddit-firesweden-2026-12.md`.
