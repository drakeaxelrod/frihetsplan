# 0004: Plans are computed in the browser

- Status: accepted
- Date: 2026-12-14

## Context
A plan needs a person's salary, balances, pension rights and spending. That is sensitive
personal data under GDPR in practice, and the product's promise is that it never asks for more
than it needs. The rules engine is pure TypeScript (ADR 0001), so it can run anywhere.

## Decision
All calculation for a plan runs in the user's browser: `@frihetsplan/rules` and
`@frihetsplan/sim` are bundled into the web app. A user's figures are not sent to a server to
compute anything. The server only receives a plan when the user chooses to save it (Phase 5),
and then only for storage and the "still on track" check that the user signed up for.

Practical rules that follow:
- The packages must run unchanged in a browser, in Node and in tests: no Node or DOM APIs, no
  I/O (enforced by ESLint in `packages/*/src`).
- Long simulations run in a Web Worker so the page stays responsive.
- Calculator state that can be shared goes in the URL fragment (`#...`), never the query string.
- No server endpoint accepts user figures for computation. If one is ever needed, it needs a
  new ADR.

## Alternatives considered
- Compute on the server: easier to tune performance, and the engine code stays
  private. But every user's finances would pass through our servers and logs, which raises
  GDPR duties and contradicts the product promise.
- Hybrid (simple calculators in the browser, simulation on the server): two paths to keep
  consistent, and still sends data for the most valuable feature.

## Consequences
- No server cost per calculation, and no user financial data to protect for free users.
- The rules engine and data ship to the client. That is acceptable: the rules are public law;
  the value is in correctness, upkeep and the product around it.
- Simulation size is limited by the user's device. Phase 4 has to measure Monte Carlo runtime
  on a mid-range phone and size the default number of paths to it.
- The "still on track" check runs server-side only for saved plans and must reuse the same
  packages, so results match what the user saw.
