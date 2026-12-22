# 0010: Host the site on Cloudflare Pages

- Status: accepted
- Date: 2026-12-15
- Supersedes: 0008

## Context
ADR 0008 put the site on Vercel's free Hobby plan. That plan is for non-commercial use only,
and this product is meant to take payment (ADR 0005). The site is static files (ADR 0004), so
any static host can serve it. Drake already has a Cloudflare account.

Terms read on 2026-12-15:

- Cloudflare's Self-Serve Subscription Agreement
  (https://www.cloudflare.com/terms/) has no non-commercial restriction on the free plan.
- Clause 2.2.1(h) forbids collecting credit card information on a property that uses the free
  services. Card details therefore never go through this site: payment uses the payment
  provider's hosted checkout page (decided in the Phase 5 payment ADR).
- Clause 2.6 lets Cloudflare change or end free services. The site is plain static files, so
  moving again is a matter of uploading `apps/web/out` somewhere else.

## Decision
- The site is the Cloudflare Pages project `frihetsplan`, served at frihetsplan.pages.dev
  until it gets its own domain.
- The project is not connected to GitHub. Nothing builds on push. `pnpm release:web` runs the
  checks, builds the static files locally and uploads `apps/web/out` with
  `wrangler pages deploy`. Deploy at milestones or when Drake asks.
- Deploying needs a wrangler login on the machine, with narrow scopes:
  `pnpm dlx wrangler@latest login --scopes account:read user:read pages:write`.
  Run wrangler from the repository, not from the home folder: there it creates a `.wrangler`
  folder that it then mistakes for its settings folder, and it reports "not authenticated".
- Response headers live in `apps/web/public/_headers` (Cloudflare's format): the no-index
  header for the period before launch, `Referrer-Policy: no-referrer` and the other security
  headers. Remove the `X-Robots-Tag` line and the robots meta tag when the site is ready to be
  found.
- Cloudflare Web Analytics and similar add-ons stay off. They are third-party scripts and need
  their own ADR (AGENTS.md).

## Alternatives considered
- Vercel Pro: allows commercial use but costs money every month before there is any income.
- Netlify free: allows commercial use, but deploys draw on a monthly credit allowance and the
  site is suspended when it runs out.
- GitHub Pages: its terms exclude running an online business.
- Cloudflare Workers with static assets: where Cloudflare now points new projects (the current
  wrangler no longer creates classic Pages projects; this one was created with wrangler 3).
  It needs wider login scopes and gives nothing a static site needs today. Moving there later
  is a small configuration change and keeps `_headers`.

## Consequences
- Cloudflare is a US company and, like any host, sees each visitor's IP address and the pages
  they load. It never sees what a visitor types into a calculator. The privacy policy has to
  name the host and say this.
- The checkout must be hosted by the payment provider. An embedded card form on this site
  would break the free plan's terms.
- What is live can lag behind `main`.
- The Vercel project and `apps/web/vercel.json` were removed on 2026-12-15.
