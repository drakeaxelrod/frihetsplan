import { describe, expect, it } from "vitest";
import { figuresUsed, type TraceStep } from "../src/trace";

describe("figuresUsed", () => {
  it("collects figure ids from nested steps without duplicates", () => {
    const trace: TraceStep[] = [
      {
        kind: "outer",
        year: 2030,
        figures: ["a"],
        inputs: {},
        output: 1,
        steps: [{ kind: "inner", year: 2030, figures: ["b", "a"], inputs: {}, output: 2 }],
      },
      { kind: "other", year: 2030, figures: ["c"], inputs: {}, output: null },
    ];
    expect(figuresUsed(trace)).toEqual(["a", "b", "c"]);
  });
});
