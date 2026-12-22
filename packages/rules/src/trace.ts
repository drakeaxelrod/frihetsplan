/**
 * Explanation traces. Every public engine function returns `Traced<T>`; the web app renders
 * the steps as "Visa uträkningen". See docs/architecture.md.
 */

/** Values a trace can hold. Amounts are öre as integers; rates are decimal strings. */
export type TraceValue = string | number | boolean | null;

export interface TraceStep {
  /** What kind of step this is, an English identifier, for example "isk.schablonintakt". */
  readonly kind: string;
  /** The income year whose rules were applied. */
  readonly year: number;
  /** Ids of the figures this step read. */
  readonly figures: readonly string[];
  readonly inputs: Readonly<Record<string, TraceValue>>;
  readonly output: TraceValue;
  /** Sub-steps, for example the tax calculation inside one projected year. */
  readonly steps?: readonly TraceStep[];
}

export interface Traced<T> {
  readonly result: T;
  readonly trace: readonly TraceStep[];
}

/** All figure ids used anywhere in a trace, in first-use order. */
export function figuresUsed(trace: readonly TraceStep[]): string[] {
  const out = new Set<string>();
  const walk = (steps: readonly TraceStep[]): void => {
    for (const s of steps) {
      for (const id of s.figures) out.add(id);
      if (s.steps) walk(s.steps);
    }
  };
  walk(trace);
  return [...out];
}
