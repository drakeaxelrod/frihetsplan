# 0019: An editorial look: warm paper, a serif for questions and figures

- Status: accepted
- Date: 2026-12-17
- Changes: the palette and typefaces chosen on 2026-12-17 (`docs/research/color-2026-12.md`)

## Context
Three outside reviews in a row rated function and usability high and the look as "polished
but interchangeable with other modern SaaS applications". The third
(`docs/research/design-review-2026-12.md`) named the causes: a floating pill navigation, a
centred hero with a gradient headline, ambient gradients, large radii, soft shadows, cards in
cards. A product that asks people to trust its figures about their retirement should look
like it was made for that, not like a template.

## Decision
- **Paper and ink.** Warm off-white ground, dark green-black text, pine green for what can be
  pressed, copper as the small accent, burgundy only for a shortfall or an error. Dark theme
  on a near-neutral dark green. All of it is in the token block of `apps/web/app/globals.css`;
  every text and control pair is checked for contrast by `apps/web/test/colors.test.ts`.
- **Chart colours are chosen by measurement, not by the palette.** Wage, pension and savings
  keep their roles (blue, copper, green) but in tones that pass the dataviz validator for
  colour-blind separation, lightness and contrast in both themes.
- **Two typefaces.** Newsreader (variable, bundled) for h1, h2 and the few large figures that
  are the answer on a page. Inter for everything that is read as interface: labels, tables,
  chart text, h3, body. Figures use tabular lining numerals.
- **Rules, not boxes.** A hairline border where a surface needs an edge, a 2 px ink rule above
  a section or an answer, no drop shadows, corners of 6 to 10 px, no background gradients.
- **The answer stands open.** A page's main result is a large serif figure on the paper with
  its scale or chart under it, not a coloured card holding more cards.
- **Geometry is checked by a tool.** `pnpm --filter layout-check check` opens the built site
  at six widths in both themes and fails on a page wider than its window, on chart labels
  that overlap or leave their chart, or on a label of a scale of years that reaches outside
  the scale.

## Alternatives considered
- **Keep the look and fix only the defects.** Cheaper, and nothing was broken. But the same
  remark had come back three times, and it is about trust, which this product sells.
- **The reviewer's chart colours as given.** They fail the checks this project already uses.
- **A full rebuild of the stylesheet.** The stylesheet has grown in layers and this adds one
  more on top. Folding the layers together is worth doing, but separately from changing the
  look, so that each can be checked on its own.

## Consequences
- `globals.css` now has an "editorial layer" at the end that overrides earlier rules. Until
  the layers are folded together, a change to a component's look may have to be made there.
- The serif carries Swedish letters and figures; it is loaded as one more font file.
- The logo keeps its own green and orange, which now sit next to a slightly different green
  and a copper. If that reads as two greens, the logo's body colour follows the pine.
- Not checked: real phones, other browsers than Chromium, a screen reader.
