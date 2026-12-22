---
name: add-rule-year
description: Add a new tax year to the rules engine. Re-verifies every figure against the new year's official pages, runs the regression suite and writes the rule-change notes. Use when a new year's rules are published.
---

# Add a rule year

1. Check that the new year's figures are published. Many are set in the autumn before; some
   later. List which are still missing and do not guess them.
2. Create `packages/rules/data/<year>/README.md` with a checklist of every id in the previous
   year. Do not create entries yet: an entry exists only once it is verified.
3. For each id, run the `verify-figure` skill for the new year and tick it off. Do not copy last
   year's value forward, even when it "usually stays the same". Ids still unverified stay under
   "Unverified" in the README. The year can be registered in `data/index.ts` while the list
   is not empty: the engine throws on any figure that is missing, so only the finished areas
   work. The year is complete, and may be called complete, only when the list is empty.
4. Look for rules that are new, removed or restructured this year (not only changed numbers):
   read the authorities' "nyheter" and yearly change summaries. New rules need new ids, engine
   code and tests.
5. Run the yearly regression suite and review every changed result. Each change must be
   explained by a figure or rule that changed.
6. Write `docs/rule-changes/<year>.md`: what changed, who it affects, with sources. Plain
   language; it feeds the user-facing notice.
7. Run the `calc-reviewer` subagent on the whole change.
8. Leave past years untouched.
9. Re-check `docs/data-sources.md`: endpoints still answer, dataset ids unchanged, new sources.
