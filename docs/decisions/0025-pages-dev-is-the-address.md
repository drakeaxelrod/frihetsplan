# 0025: frihetsplan.pages.dev is the site's address

- Status: accepted
- Date: 2026-12-22
- Changes ADR 0020 (frihetsplan.se as the address).

## Context

`frihetsplan.se` was registered on 2026-12-18 for a paid service. Since everything became free
(ADR 0022) Drake has set the name to not renew, so it lapses on 2027-12-18. Links, search
results and the README that name it would then break, and whoever registers the name next
would get its visitors.

## Decision

- The address the site names for itself is `https://frihetsplan.pages.dev`: canonical links,
  sitemap, robots, README, the issue form and `AGENTS.md`.
- `frihetsplan.se` keeps serving the same pages until it lapses. Its pages point to the
  pages.dev address as canonical, so search engines move over in the meantime.
- Contact goes through GitHub issues first. `kontakt@frihetsplan.se` and
  `security@frihetsplan.se` work while the domain does and are named as the second way in.

## Consequences

- Before 2027-12-18 the two mail addresses are taken out of the contact page, the privacy
  page, `SECURITY.md` and `apps/web/lib/kontakt.ts`.
- No redirect from the .se name to pages.dev is set up. One can be added in Cloudflare while
  the zone exists, to move visitors and not only search engines.
- If the name is renewed after all, this record is replaced and `SAJT` changed back.
