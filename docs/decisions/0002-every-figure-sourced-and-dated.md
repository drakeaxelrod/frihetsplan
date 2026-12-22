# 0002: Every figure is sourced, dated and versioned by year

- Status: accepted
- Date: 2026-12-14

## Context
Rates, thresholds, base amounts and pension ages change yearly. A wrong figure silently produces
wrong plans, and trust is the product.

## Decision
A figure enters `packages/rules/data/<year>/` only with an official source URL, the date it was
read and the period it applies to. No figure is written from memory. Past years are not edited
when rules change; a new year is added.

## Alternatives considered
- A single "current" constants file: simple, but loses history and makes yearly diffs invisible.
- Citing secondary sources: faster, but they are often out of date.

## Consequences
Adding a year takes real research time. In return, results can show which year's rules they
use, rule changes can be explained to users, and old plans stay reproducible.
