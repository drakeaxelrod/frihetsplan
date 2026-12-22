---
name: verify-figure
description: Verify a Swedish tax or pension figure against its official source and record it in the rules data with a worked-example test. Use before adding or changing any number in packages/rules/data.
---

# Verify a figure

1. State exactly what is needed: the figure, the year, and where the engine uses it.
2. Run the `rules-researcher` subagent for it. If it returns `UNVERIFIED`, stop: do not add the
   figure. List it under "Unverified" in `packages/rules/data/<year>/README.md` and tell the
   user.
3. Add or update the entry in `packages/rules/data/<year>/` with `id`, `value` (a decimal
   string exactly as the source states it), `unit`, `appliesTo` and `source` (title, url,
   readOn). Keep the existing `id` if the figure existed in earlier years. Put the verbatim
   quote from the source in `notes`.
4. Add a test with a worked example that uses the figure, taken from the same official page or
   the authority's calculator. Comment the test with the source.
5. Run `pnpm --filter rules test` (this includes the data validator).
6. If the figure differs from last year's, add a line to `docs/rule-changes/<year>.md`.
7. For anything beyond a single constant, run the `calc-reviewer` subagent on the diff.
8. If the figure has a machine-readable official source (`docs/data-sources.md`), add a
   comparison for it in `tools/check-rules`. If the code cites a law that is not yet in
   `tools/check-rules/src/laws.ts`, add it there.
