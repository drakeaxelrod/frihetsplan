# Fourth external review: UI, UX and design handoff, 2026-12-17

Handed over by Drake on 2026-12-17, after the editorial redesign (ADR 0019) was live. This is
a summary of the handoff's backlog and what was done the same day. The review covered the
public desktop site in Chrome at about 1 363 × 936 px in both themes. It did not cover the
signed-in pages, checkout, phones, other browsers or the correctness of the calculations.

Its recommendation: keep the editorial design; make the assumptions behind each figure
unambiguous; make the effect of an edit visible without scrolling. Reviewer's overall score
8.6 of 10, up from 7.3.

| ID | Work | Done |
| --- | --- | --- |
| FP-01 | Milestone wording named the wrong return assumption ("93,6 % … med mellanantagandet" for the careful target) | Fixed. Each milestone carries the assumption its sum was worked out with; heading and sentence are written per milestone, not assembled from labels. Status comes from unrounded amounts; a zero target is "reached" without a division |
| FP-02 | In Risk, the selector changed the grid but not the stress tests or the spending figure | Fixed. One selector above the section governs the grid, "Vad tål planen?" and "Hur mycket går att spendera?"; each names the assumption under its heading. The choice is for the view only and is not saved. A slower answer for an earlier choice is dropped |
| FP-03 | Old figures stayed on screen for a moment after the sliders moved | Fixed on the front page and in the planner: figures that belong to earlier settings are dimmed and marked busy until the new ones are ready, with "Räknar om …" if it takes long enough to notice. Calculation runs in the browser in one pass, so answers cannot arrive out of order |
| FP-04 | "Tidigaste ålder: Ingen" sounded permanent | Fixed: says that the goal is not reached with these assumptions, at what age the money runs out, and up to which age was tried |
| FP-05 | Glow under the example, two overlapping cards, lone trust item, anchor position | Fixed: no glow, the summaries are inside the example in normal flow, "Håller" stands next to the chosen age with the earliest age explained, the trust line is one row or one column |
| FP-06 | Working pages used the front page's type scale; badge collided with Ä | Fixed: smaller headings on working pages, the badge above them is gone, shorter intro. The tabs on the tracking page start at about 540 px in a 768 px high window, was about 675 |
| FP-07 | The same range said four times in the planner; result scrolls out of view while editing | Shorter headline (figure, what it is, year and assumption); the scale carries the range. A one-line summary appears at the bottom while the answer is out of view. When saving more leaves the year unchanged, the extra sum at the year the wage stops is shown, stated as a year-end figure |
| FP-08 | Pricing buttons at different heights | Fixed: name, price, terms and action share grid rows across the cards. Billing copy as proposed |
| FP-09 | Regression fixtures and checks | The planner fixture (Malmö, born 1984) and the risk grid fixture are pinned in `apps/web/test/review-fixtures.test.ts`; every figure in the handoff matched the engine. `tools/layout-check` now covers nine widths, both themes, the slider extremes and slider alignment: 306 views |
| FP-10 | Inspect and compare cells in the risk grid | Partly: a cell can be chosen by pointer, touch or keyboard and is read out in a fixed place under the grid. No pinned comparison of two cells, no margin states |
| FP-11 | Frihetslinjen | Not built |

Not done from FP-09: screenshot comparison, Firefox and WebKit, 200 % zoom, a screen reader,
the signed-in and purchase flows. The usability prompts are added to
`docs/usability-test.md`.
