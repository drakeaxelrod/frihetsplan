// Runs the validator over every data year. There are no years yet (Phase 1 adds the first);
// this test starts checking each one as soon as it is registered in data/index.ts.
import { describe, expect, it } from "vitest";
import { validateFigures } from "../src/figure";
import { DATA_YEARS } from "../data/index";

describe("rules data", () => {
  it("every registered year passes the validator", () => {
    for (const [year, figures] of Object.entries(DATA_YEARS)) {
      expect(validateFigures(Number(year), figures), `year ${year}`).toEqual([]);
    }
  });
});
