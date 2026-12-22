# How pension is earned: what is a rule and what is a forecast

Read on 2026-12-21 by the `rules-researcher` agent, for the question "what can honestly be
computed when someone's wage changes, for example from full time to 80 %?". The figures that
went into the engine are in `packages/rules/data/`; this file records the reasoning and what
was left out.

## What is decided, and is in the engine
| Rule | Value | Source |
| --- | --- | --- |
| Pension rights as a share of the pensionsunderlag | 16 % inkomstpension, 2.5 % premiepension, each rounded down to whole kronor | Socialförsäkringsbalken 61 kap. 6 § |
| Ceiling on pensionsgrundande inkomst | 7.5 inkomstbasbelopp, on the income after the allmän pensionsavgift | SFB 59 kap. 4 § |
| Allmän pensionsavgift | 7 %, on income up to 8.07 inkomstbasbelopp | Lag (1994:1744) 2-3 §§ |
| Highest pensionsgrundande inkomst | 625 500 kr (2026), 649 500 kr (2027) | Skatteverket; Pensionsmyndigheten |
| ITP 1 premium | 4.5 % up to 7.5 inkomstbasbelopp, 30 % from there to 30; from 25 until the month before 66 | ITP-planen avd. 1 (PTK), 7.1; Collectum |
| Avtalspension SAF-LO premium | 4.5 % and 30 %, threshold 7.5 inkomstbasbelopp; from 22 to 65; Fora keeps 1.5 % of it | Fora |
| AKAP-KR premium | 6 % and 31.5 %, threshold 7.5 inkomstbasbelopp per half year, wage capped at 30; until 69; credited only above 0.75 % of the inkomstbasbelopp per half year | AKAP-KR (SKR) §§ 2-3; LAS 32 a § |
| Lowest income for pension rights, and the oldest who earn none | 42.3 % of the prisbasbelopp; born 1937 or earlier | SFB 59 kap. 5 and 6 §§ |

The first four were already in the data for the salary-exchange calculator and matched the
sources when re-read.

## What is not decided, and is therefore not computed
A pension per month at a given age needs all of these, and none is a rule today:

- **Indexation of the balance** each year until withdrawal: inkomstindex or balansindex,
  arvsvinstfaktor and förvaltningskostnadsfaktor (SFB 62 kap. 5, 18-19 §§). Set year by year.
- **Delningstal.** Final only for cohorts up to those born 1960, preliminary for 1961 to 1963
  (Pensionsmyndighetens föreskrifter, latest PFS 2026:2). Nothing exists for anyone born 1964
  or later. The riktålder that fixes it is itself a forecast for younger cohorts.
- **Premiepension:** fund returns, and a delningstal that Pensionsmyndigheten itself describes
  as "baserat på en prognos".
- **Tjänstepension:** return, fees, and the insurers' conversion terms, which they do not
  publish.

So the engine reports what is **earned in a year** (pension rights, premium), exactly, and
stops there. `packages/sim/src/deltid.ts` says this in its header and the page says it under
the result.

## Left out because it could not be verified
- **SAF-LO for 2027.** The page's text is in 2026 kronor; its 2027 figures are in a
  calculator on the page that was not read. Computed for 2026 only.
- **SAF-LO's upper wage limit.** Not read. Wages above 30 inkomstbasbelopp are not computed.
- **AKAP-KR from 69,** where the rate becomes 6 % on the whole wage, and its
  nedtrappningsförmån (working time down to 80 % with the avgift counted on the full wage, by
  individual agreement). Not computed; the page says so.
- **PA 16.** The Kåpan Flex share was reported as 0.7 or 1.7 % depending on birth date and not
  confirmed. No premium is stored.
- **ITP 2 and the defined-benefit part of PA 16 avdelning II.** Not a share of wage; cannot be
  computed from a premium rate.
- **Pensionsgrundande belopp** (years with small children, studies, sickness compensation).
  They can offset part of the loss from part-time work. Not sourced.

## Pages to link to, not to quote figures from
Pensionsmyndigheten has several pages on part-time work whose example percentages differ from
each other across years. The evergreen one is "Händelser i livet som kan påverka pensionen".
The calculator links there and reproduces none of the percentages.

## What the independent review changed
The first version of this was reviewed by `calc-reviewer` on 2026-12-21, which re-read the
sources. Every rate, threshold and quote matched. It found, and the code now has: Fora's fee
of 1.5 % on SAF-LO (the first version stored what the employer pays and called it what
reaches the pension); no pension rights for those born 1937 or earlier or below the lowest
income; AKAP-KR until 69 instead of an unsourced 65, and its floor for small premiums; no
wage cap shown for SAF-LO, since none was read; and wording on the page that said "no premium"
where it meant "not computed here".
