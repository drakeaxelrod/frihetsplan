# Third external review: design, 2026-12-17

Handed over by Drake on 2026-12-17 with an interactive design study
(an outside document, not kept in this repository). This is a summary of the review and what was
done about each point the same day. The reviewer looked at the public desktop site in both
themes; phones, the signed-in pages and other browsers were not covered.

## The reviewer's verdict
Functionality 9, usability 8.5, visual consistency 8, typography 7, data visualisation 7,
brand identity 6.5, originality 6, emotional appeal 6. "The visual design still has several
characteristics associated with AI-generated SaaS websites": a floating pill navigation, a
centred hero with a gradient headline, ambient gradients, very round corners, cards inside
cards, soft shadows, checkmark lists. Proposed direction: "Scandinavian financial editorial",
with warm paper, a serif for questions and key figures, fine rules, and time as the identity.

## Defects found on the live site
| Defect | Done |
| --- | --- |
| The next-milestone text contradicted itself ("7 166 kr kvar till utan fler insättningar", then a sentence saying the plan already holds) | Fixed: each milestone has a sentence for "missing" and a description that is true before and after. Tested around the line |
| Flag and pension markers overlap when work ends the year before the pension | Fixed: two lanes; one marker when it is the same year |
| End labels of the balance chart overlap when the lines converge | Fixed: placed in the order the lines end, a line apart, kept inside the plot, with leader lines |
| The page was briefly wider than the window during load | A chart can no longer be wider than its container before it is measured. Not reproduced, so not confirmed fixed |
| The third slider sat lower because its label wrapped | Fixed: shorter labels, tracks aligned |
| Pricing actions needed a second scroll | Fixed: the actions come straight after the price |
| Too many layers in the plan result | Fixed: the answer stands open on the page with one age scale in place of three tiles |
| "Holds to 2077" against "runs out 2077, one year early" | Fixed: "Sista helt finansierade år 2076. Underskott från 2077", and what is left at the end is a separate column from what would be needed today |

## Direction, and what was taken
| Proposal | Done |
| --- | --- |
| Warm paper, forest ink, pine, copper, burgundy; a dark theme on a near-neutral ground | Yes, as tokens (ADR 0019). All text pairs pass the contrast test |
| Slate blue, pine and copper as chart colours | Not as given: slate reads as grey and pine and copper are too close for red-green colour blindness (dataviz validator). Adjusted to a bluer blue, a brighter copper and a lighter pine that pass |
| Newsreader for headings and key figures, Inter for everything else | Yes |
| An integrated masthead instead of a floating capsule | Yes |
| Smaller corners, fine borders instead of soft shadows, no ambient gradients, no gradient headline | Yes |
| Asymmetrical hero with "När kan du sluta jobba?" | Yes |
| Earliest retirement as points on one age scale | Yes, in the plan result |
| "Vad flyttar året?" as a dot plot around the plan's year | Yes |
| Change since last check-in as a waterfall | A strip that splits the change into deposits and change in value, with the totals beside it |
| Resilience heatmap: retirement age against spending | Yes: "Slutår mot utgifter", one projection per cell, in the Risk section |
| Stress tests on a common time axis | No: still a table |
| Automated visual regression testing | Partly: `tools/layout-check` checks page overflow and overlapping chart labels at six widths in both themes. It does not compare screenshots and runs in Chromium only |
| "Frihetslinjen", a draggable timeline of a whole financial life | No |
| Custom illustrations with the bird, a motion system, a historical heatmap, monthly or nominal views in the charts | No |
