# 0006: Official APIs feed imports and checks, not the live site

- Status: accepted
- Date: 2026-12-14

## Context
The product's promise is that its figures are right and current. Figures are entered by hand
from official pages with a source and a date (ADR 0002). That makes each figure trustworthy on
the day it is read, but nothing notices when an authority later publishes a new year, corrects
a page or amends a law. Several official sources have open APIs or data files
(`docs/data-sources.md`); others only have web pages.

Fetching figures live from those APIs in the user's browser would be the simplest way to be
"up to date", but it would make results depend on third-party uptime, make a calculation
impossible to reproduce later, skip the review every figure gets, and tell the authority's
server which user is calculating what.

## Decision
1. **The site never fetches rules at run time.** It ships with reviewed data, and a result
   always names the year and the figures it used.
2. **Import where an API exists.** Large tables (tax rates per kommun and församling, tax
   tables, grundavdrag tables) are written into `packages/rules/data/<year>/` by an import
   script from the official API, with the dataset URL and fetch date as the source. The result
   goes through review like any other figure.
3. **Check everything on a schedule.** A scheduled job (GitHub Actions; daily from November to
   January, weekly otherwise) does three things and opens an issue when something differs:
   - compares each stored figure that has an API with the API's current value;
   - watches the laws the engine cites (Riksdagen metadata, the SFS feed) for amendments;
   - watches the pages behind figures that have no API for changes, and for the next year's
     pages appearing.
   It never changes rules data by itself. A person or an agent then runs `verify-figure`.
   A passing run commits its date to `apps/web/data/rules-checked.json`, and nothing else.
4. **Show it.** The site states when the rules were last checked against the official sources
   and for which income years the data is complete.

Import and check scripts live in `tools/`, outside the pure packages, because they do I/O.

## Alternatives considered
- Live API calls from the browser: rejected for the reasons in the context.
- Fully automatic updates from APIs: fast, but an upstream error or format change would go
  straight to users, and most constants have no API anyway.
- Manual re-checks only: what we have now; relies on someone remembering.

## Consequences
- Being current becomes something we can show a date for, not just claim.
- The checker is one more thing to maintain, and page-change detection will raise false alarms
  that someone has to look at.
- Municipal tax can come from Skatteverket's open data instead of the user typing a rate, once
  the importer exists.
- SCB's old API version is being switched off; build on v2 only.
