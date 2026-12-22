# 0024: Voluntary contributions through a plain link

- Status: accepted
- Date: 2026-12-22
- Adds to ADR 0022 (everything is free) and keeps ADR 0005 (no money from providers).

## Context

The site is free and has running costs (the domain). Drake wants visitors who find it useful
to be able to contribute, without selling anything and without bringing back accounts,
payment code or third-party scripts.

## Decision

- One plain link to a Ko-fi page (`https://ko-fi.com/drakeaxelrod`): in the footer, on the Om
  page, in the README and in `.github/FUNDING.yml`.
- **A link, not a widget.** No Ko-fi script, button image or embed is loaded, so the content
  security policy stays as it is and nothing is sent to Ko-fi until a visitor follows the link.
- **A contribution buys nothing.** No features, perks, tiers, names on the site or priority.
  Anything given in return would make it a sale, which ADR 0022 rules out and which would
  raise VAT and consumer-law questions.
- Never from financial providers, as before: no sponsored placement follows from money given.
- The copy describes the option once and does not ask repeatedly. No banners or pop-ups.

## Consequences

- Contributions received are Drake's own income to declare. Skatteverket's public guidance
  (read 2026-12-22) treats voluntary donations for running a channel, blog "eller liknande"
  as taxable, declared as hobby income on bilaga T2:
  https://www.skatteverket.se/privat/skatter/arbeteochinkomst/inkomster/esportspelochstreaming.4.41f1c61d16193087d7f125cd.html
  A calculator site is not named there, so this is by analogy; Rättslig vägledning was not read.
- The privacy page says where the link goes and who handles a payment.
- If Ko-fi is replaced or removed, the link is changed in the places listed above.
