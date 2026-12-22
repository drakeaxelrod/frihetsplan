# Usability test: how to run it

Nothing on the site has been tried by a person who did not build it. This is the plan for a
first moderated round. It follows the tasks in the UI and UX audit of December 2026 (an outside review; kept out of this repository, since it is not ours to republish) and adds
the parts built after the audit. Drake runs it; an agent cannot.

## Who and how many
Five people is enough for a first round. Aim for a mix:

- two who have never planned for retirement,
- two who already follow FIRE and use a spreadsheet or another tool,
- one couple who plan together (counts as one session).

No one who has seen the site before. Friends are fine for the first round as long as they are
asked to be blunt.

## Rules for the session
- 30 to 40 minutes, one person at a time, on their own phone or laptop. At least two sessions
  on a phone.
- Invented figures only. Hand over the persona below on paper. Do not ask for, look at or
  write down the participant's real balances or pay.
- Ask them to think aloud. Do not explain a label or a chart before they have tried. When
  they ask "what does this mean?", answer "what do you think it means?" and note the label.
- No recording without a yes beforehand. Notes on paper are enough. No tracking is added to
  the site for the test.
- Say at the start: "We are testing the site, not you. Nothing you do is wrong."

## Persona to hand over
Invented. Sam, born 1988, lives in Uppsala. Pay 46 000 kr a month before tax, saves 8 000 kr
a month, has 650 000 kr in an ISK. Wants to stop at 60 and live on 26 000 kr a month after
tax. For the couple task add Kim, born 1990, pay 39 000 kr, saves 5 000 kr, 300 000 kr in an
ISK.

## Tasks
Read each task aloud, one at a time. Stop a task after five minutes and move on.

| # | Task | What to watch for |
| --- | --- | --- |
| 1 | "Find out when Sam could stop working." (Start on the front page.) | Which page they choose, time to a first result, whether the two numbered questions in the result are understood |
| 2 | "Now do it for Sam and Kim together, without looking up any pensions." | Time to result, detours, whether they notice the notice that pensions are left out |
| 3 | "The result gives two different years. Explain each of them in your own words." | Whether "earliest year to stop" and "the year the money runs out" are told apart |
| 4 | "Look at the charts. What happens between the last pay and the first pension? When is the money gone in the careful case?" | Whether the marked gap, the legend and the note about the empty year are found and read correctly |
| 5 | "Sam expects to inherit 400 000 kr in 2035 and to buy a car for 250 000 kr in 2030. Put that in." | Whether "Engångsbelopp" is found under section 4, whether "after tax" is noticed |
| 6 | "Check what it costs, then come back to the figures you typed." | Whether the draft is still there, what they believe they would pay and when |
| 7 | Open `/uppfoljning/` (the example). "Is this person on course? How do you know?" | Whether the headline outcome is read before the chart, wrong readings of the progress bar |
| 8 | "The bar says nearly 100 %. Can this person stop saving? Stop working?" | Whether the two thresholds and "does not mean you can stop working today" are understood |
| 9 | "Under 'Vad tål planen?', what happens if the stock market falls? Is that a forecast?" | Whether stress tests are read as what-ifs and not predictions |
| 10 | "What would you get for paying, in your own routine?" | Whether an ongoing benefit is described without prompting, or only "saving the plan" |

Signed-in tasks (check-in, import of several check-ins, reminders) need an account with Plus.
Run them only once a test account has been given access by hand, and only with the invented
figures.

## Further prompts, from the handoff of 2026-12-17
Use these on the tracking example after the tasks above.

- "Kan du sluta spara i dag? Kan du också sluta arbeta i dag?" Does the participant keep the
  two goals apart?
- In Risk, switch the return assumption. "Vad ändrades på sidan, och vad ändrades inte?" Can
  they tell which figures follow the selector?
- "Hur påverkas planen om du sparar 1 000 kr mer men slutåret är oförändrat?" Is the extra
  sum found?
- "Jämför att sluta vid 58 och 62. Gå sedan tillbaka till din ursprungliga plan." Does the
  plan as it stands remain clear?
- "Vad betalar du i dag om du väljer årsbetalning?" Is the monthly figure understood as an
  equivalent and not a charge?

The first thing to learn is whether people can say what the plan assumes, what changed and
what stays uncertain.

## What to write down per task
- Done without help, done with a hint, or not done.
- Time, roughly.
- Every wrong reading of a number, a label or a chart, in the participant's own words. These
  matter most: a reduction in wrong financial readings counts for more than more clicks on
  the price.
- Where they hesitated or went back.
- Anything they took as advice ("it tells me to save more").

## Afterwards
- The same wrong reading from two of five people is a defect: open an issue with the label or
  chart, the reading, and the participant's words.
- Anything read as advice is a compliance defect (`docs/compliance.md`) and goes first.
- Write a dated summary in `docs/research/` and link it from ADR 0016.

## What has been checked without people
Automated only, in headless Chromium: no horizontal overflow at 320, 375, 390 and 768 px in
light and dark, touch targets in the header at 44 px, colour contrast by test. Not checked:
real phones, screen readers (VoiceOver, TalkBack, NVDA), 200 % zoom with real text settings.
