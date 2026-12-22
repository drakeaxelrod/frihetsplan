# 0008: Host the site on Vercel at a temporary address

- Status: superseded by 0010 on 2026-12-15 (the free plan is for non-commercial use only)
- Date: 2026-12-14

## Context
The calculators are built and need to be reachable so they can be tried on real devices. The
site is static files (ADR 0004): nothing is computed or stored on a server. Drake chose Vercel
and the address frihetsplan.vercel.app for now. A domain, the waitlist and measurement come
later in Phase 2.

## Decision
- The site is the Vercel project `web` in Drake's personal scope, connected to the GitHub
  repository with `apps/web` as its root. It is served at frihetsplan.vercel.app.
- Vercel does not build on push: automatic deployments are switched off in
  `apps/web/vercel.json` (`git.deploymentEnabled: false`), so that development does not use up
  builds. The site is updated on purpose with `pnpm release:web`, which runs the checks first
  and then deploys with the Vercel CLI. That needs `vercel login` and the repository linked to
  the project (`pnpm dlx vercel@latest link --project web`; the link is stored in the
  git-ignored `.vercel/` folder).
- While the site is on the temporary address it asks search engines not to index it (a robots
  meta tag and an `X-Robots-Tag` header in `apps/web/vercel.json`). Remove both when the
  site moves to its own domain and is ready to be found.
- Vercel Analytics, Speed Insights and similar add-ons stay off. They are third-party scripts
  and need their own ADR (AGENTS.md).
- Responses carry `Referrer-Policy: no-referrer` so that outgoing links to sources do not
  reveal which page a visitor came from.

## Alternatives considered
- A server Drake runs himself: full control and EU location, but more to operate for a site
  that is only static files today.
- Waiting for a domain: delays testing on real devices for no gain.

## Consequences
- Vercel is a US company and, like any host, sees each visitor's IP address and the pages they
  load. It never sees what a visitor types into a calculator, because that stays in the
  browser. The privacy policy written before launch has to name the host and say this.
- The waitlist stores email addresses, which is personal data. Where that is stored (and
  whether on Vercel) is decided in its own ADR, with EU storage as the requirement.
- What is live can lag behind `main`. Deploy at milestones, or when Drake asks, not after
  every change.
