# Glossary

Swedish terms used in code, docs and copy. Identifiers drop å, ä, ö (`riktalder`). This file
defines meaning only; figures live in `packages/rules/data/`.

| Term | Identifier | Meaning |
| --- | --- | --- |
| ISK (investeringssparkonto) | `isk` | Investment savings account taxed yearly on a standard rate, not on gains |
| KF (kapitalförsäkring) | `kf` | Endowment insurance wrapper, taxed in a similar standard-rate way |
| Aktie- och fondkonto / depå | `af` | Ordinary account, taxed on realised gains |
| Schablonintäkt | `schablonintakt` | The standard income ISK tax is calculated from |
| Statslåneränta | `statslaneranta` | Government borrowing rate; an input to ISK and KF taxation |
| Allmän pension | `allman_pension` | State pension |
| Inkomstpension | `inkomstpension` | Main pay-as-you-go part of the state pension |
| Premiepension | `premiepension` | Funded part of the state pension |
| Garantipension | `garantipension` | Guaranteed minimum state pension |
| Tjänstepension | `tjanstepension` | Occupational pension paid for by the employer |
| ITP1, ITP2, SAF-LO, AKAP-KR, PA16 | same, lowercase | The main occupational pension schemes |
| Riktålder | `riktalder` | Target retirement age that other pension ages are tied to |
| Löneväxling | `lonevaxling` | Salary sacrifice into occupational pension |
| Inkomstbasbelopp | `inkomstbasbelopp` | Income base amount; many thresholds are multiples of it |
| Prisbasbelopp | `prisbasbelopp` | Price base amount; other thresholds are multiples of it |
| Grundavdrag | `grundavdrag` | Basic tax allowance, higher from a certain age |
| Jobbskatteavdrag | `jobbskatteavdrag` | Earned income tax credit |
| Kommunalskatt | `kommunalskatt` | Municipal income tax; varies by municipality |
| Statlig inkomstskatt | `statlig_skatt` | State income tax on taxable income above the skiktgräns |
| Skiktgräns | `skiktgrans` | Taxable income (after grundavdrag) above which state income tax applies |
| Brytpunkt | `brytpunkt` | Gross income (before grundavdrag) where state income tax starts; depends on age |
| Inkomstår | `inkomstar` | Income year: the calendar year income is earned. Data folders are named by it |
| Förvärvsinkomst | `forvarvsinkomst` | Earned income, including pension income; taxed municipally and by the state |
| Kapitalinkomst | `kapitalinkomst` | Capital income, taxed separately from earned income |
| Pensionsinkomst | `pensionsinkomst` | Pension payouts; taxed as earned income, but not all credits that apply to wages apply to them |
| Uttagsålder | `uttagsalder` | Age at which a pension payout starts |
| Utbetalningstid | `utbetalningstid` | Payout period of an occupational or private pension |
| Avkastningsskatt | `avkastningsskatt` | Yield tax on pension and endowment capital |
| Uttagsplan | `uttagsplan` | Withdrawal plan: what is taken from where, each year |
| Bron | `bro` | The bridge: living on own savings until pensions start |
| minPension | n/a | Service where people see all their pension pots in one place |

## Code terms (English)

| Term | Meaning |
| --- | --- |
| `Ore` | An amount of money as an integer number of öre (ADR 0003) |
| `Rate` | An exact decimal rate, parsed from a figure's decimal string (ADR 0003) |
| `Figure` | One sourced, dated value in `packages/rules/data/<year>/` |
| `Trace` | The record of how a result was computed: steps, figure ids, inputs, outputs |
| `Situation` | Everything the engine needs about one person for one year, built by `web` |
| Engångsbelopp | `handelse`, `handelser` | A one-off amount in one year of a plan, in or out, after tax: an inheritance, a sale, a large purchase |
| Utgiftsändring | `utgiftsandring`, `utgiftsandringar` | A lasting change in the yearly spending from one year on: a mortgage paid off, children who move out |
| Avstämning | `avstamning` | A check-in: what the accounts were worth on a given day, typed by the user |
| Påminnelse | `paminnelse` | An email that says it is time to check in, or that paid access is about to renew or end |
| Pensionsrätt | `pensionsratt` | What a year's income adds to the allmän pension: a sum in kronor, not a pension per month |
| Pensionsgrundande inkomst | `pensionsgrundandeInkomst` | The income pension rights are counted on: the wage less the allmän pensionsavgift, up to a ceiling |
| Deltid | `deltid` | Working a share of full time; in the engine, the comparison of a year at full time with a year at a lower share |
| Premie | `premie` | What the employer pays in to the occupational pension, as a share of the wage |
