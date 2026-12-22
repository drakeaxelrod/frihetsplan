# 0001: Rules engine as a separate, pure package

- Status: accepted
- Date: 2026-12-14

## Context
The product's value is being correct about Swedish rules and staying current as they change
every year. Calculations must be testable against official examples and reusable in the web
app, emails and PDF exports.

## Decision
All tax and pension logic lives in `packages/rules` as pure TypeScript functions over versioned,
sourced data. It has no I/O and no framework imports. `packages/sim` builds projections on it.
`apps/web` contains no financial logic.

## Alternatives considered
- Logic inside the Next.js app: fastest start, but untestable in isolation and tangled with UI.
- A spreadsheet-style formula store: flexible, but hard to test and to trace.

## Consequences
More structure up front. In return, a new tax year is a data change plus tests, results can be
explained from traces, and the engine can run in the browser so user data need not leave it.
