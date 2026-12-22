# r/firesweden: what people ask a Swedish FIRE calculator for

Read 2026-12-21: the thread "FIRE calculators" in r/firesweden
(https://www.reddit.com/r/firesweden/comments/1u283ge/fire_calculators/), the post and its 59
comments. The post presents another free tool (maclaine.se/finance); the comments are users
saying what they miss in it. They are opinions of a handful of people, not a survey, and no
figure here comes from them. Nobody is quoted by name.

## What was asked for, and where Frihetsplan stands

| Asked in the thread | Frihetsplan |
| --- | --- |
| The answer to "when can I stop" first on the page | The result opens with the earliest year |
| Sliders for saving and spending next to the chart | Front-page example; what-if rows in the plan; Frihetskurvan |
| A page that does not move sideways on a phone ("most users are on a phone") | Checked by `tools/layout-check` at nine widths |
| Clear what is before and after tax; pensions compared with spending on the same basis | Pensions are typed before tax and taxed by the rules engine. New: a line saying what share of the spending the pensions cover after tax in the plan's last year |
| The bridge: own savings until tjänstepension and allmän pension start, each with its own age | The core of the plan |
| A forecast from minPension assumes work until the payout, so it is too high for someone who stops at 45 | New: the result says so when a person stops before an allmän pension or tjänstepension that is filled in, with links to what minPension and Pensionsmyndigheten state. The amounts are still used as typed; see below |
| Partner in the same calculation, each taxed alone | Two people since the household plan |
| Coast FIRE: saving stops at an age while the wage goes on | Built on the second attempt: "Slutar spara vid" per person (`sparaTillAlder` in `packages/sim`), see below |
| Different tjänstepension amounts in different periods | A row per pension with from and to ages |
| Tjänstepension without a collective agreement, typed as a monthly amount | Yes |
| Birth year, not age | Yes |
| Save what was typed, and get it back if it is lost | Saved plans with an account. New: a link that carries the plan (`apps/web/lib/dela.ts`), without an account |
| Named scenarios | Saved plans have names; comparing two side by side is not built |
| ISK against an ordinary account when withdrawing; tax that changes at riktåldern | The order of withdrawals is compared with its tax; the higher grundavdrag is in the rules engine |
| Every constant with its source and the date it was checked | New: `/kallor/` lists every figure of the rules year. Each result already listed its own |
| An explanation of the terms for beginners | New: `/ordlista/`, short explanations without figures (those are on `/kallor/`) |
| A setting for inflation | Everything is in today's money; no setting, on purpose |
| Other countries' pensions | Not built: the tax on a foreign pension depends on a treaty per country |

## Not taken from the other tool

- A flowchart of what to do with money in which order. It tells a person what to do, which
  this product does not (`docs/compliance.md`).
- Monte Carlo with a chosen volatility. ADR 0021 uses historical periods instead.
- English. All copy is Swedish by decision; several people in the thread write in English, so
  it is a question for Drake rather than a closed one.

## What the forecast warning rests on

Read 2026-12-21 by the rules-researcher.

- minPension, "Så beräknar vi din pensionsprognos"
  (https://www.minpension.se/allt-om-pensioner/pensionsprognos/sa-beraknar-vi-din-pensionsprognos):
  "I våra prognoser antar vi att du tjänar in pension fram till månaden innan du börjar ta ut
  100 procent." and, for other pensions, "När vi gör en prognos antar vi att du tjänar in
  pension fram till månaden innan du börjar ta ut den."
- "Standard för pensionsprognoser" (PM59003, March 2022, hosted by Pensionsmyndigheten),
  section 2.1: income is to be "oförändrad fram till pensionen" and "inga antaganden om avbrott
  i pensionssparandet" are made.
- Pensionsmyndigheten, "Se din pensionsprognos": "Beloppet som visas förutsätter att du
  behåller ungefär det löneläge du har idag under resten av ditt arbetsliv."
- minPension lets a user set an earlier last month of work under Simulera (its own blog,
  2026-12-15). The pages the note links to do not say so, so the note speaks only of "den
  färdiga prognosen" and leaves the setting out.
- Private pension saving is left out of the note: the sources say nothing about private
  payments going on, and they are not tied to the wage.
- No source says in so many words that the forecast overstates for someone who stops early.
  The text therefore says the amount "kan vara högre", not that it is.

Not built: working out the lower pension ourselves. It would need the person's pension
capital, a return on it and the divisor each scheme uses, none of which we have from a source.

## An age at which the saving stops

A first version was written, reviewed and taken out the same day: the projection was right,
but the solver, the margin, the curve, the what-if rows and several sentences still read the
plan's saving as what is saved. The second version, which is the one in the code:

- `Person.sparaTillAlder` in the projection: no planned saving from the year of that age, in
  the years when everyone works. In years when someone has stopped, the plan's saving is not
  used at all (what is over after the spending is saved, as for every household), and the
  texts say "månadssparandet" and "så länge alla arbetar" for that reason.
- The age is passed on also when it is at or after the age to stop working, because every
  search for another year moves that age and the saving must still stop where the user said.
- An age already reached is the same as saving nothing, and `tolka` passes it on as a saving
  of zero with no age. Everything that prints the plan's saving then prints zero.
- Extra saving in the what-if rows is shared as the curve and the solver share it
  (`medSparande`), so the three agree, and it stops at the same age. Wherever a saving is
  changed or asked for, a sentence says so (`SPARSTOPP_NOT`).
- The expected course on the tracking page is projected from the year the plan was saved, not
  from the rules year. Before, every age in a plan came a year early for each year the rules
  had moved on; with an age for the saving that lost a year of deposits.
- An age is between 18 and the latest age to stop working, or it is asked for again.

Known and left: once the age is reached, a hypothetical saving (the curve, "sparar mer") has
no age to stop at, so the answers jump between the year before the age and the year of it.
After the saving stops, the year's tax on the savings comes out of the accounts although the
person has a wage, as in every year without a deposit.

## The link that carries a plan

`apps/web/lib/dela.ts`. The plan is in the part of the address after the hash, which a browser
does not send to a server. A link is input from a stranger: the review found that a kommun
code the rules do not know made the plan page throw on every reload of the tab. A plan read
from anywhere now gets an unknown kommun emptied and a length of plan the form cannot give
refused (`lasPlan`), and `tolka` asks for the kommun again instead of throwing.

## Also in the thread
The forum at rikatillsammans.se was named as a place where people who plan for FIRE give
feedback on tools.
