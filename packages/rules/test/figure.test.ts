// Tests for the figure validator. The fixture below is fictional: its value is not a real
// figure, and the URL is only the authority's front page.
import { describe, expect, it } from "vitest";
import { isAcceptedUrl, validateFigures, type Figure } from "../src/figure";

const valid: Figure = {
  kind: "scalar",
  id: "test.fictional_figure",
  value: "12.34",
  unit: "percent",
  appliesTo: { from: "2030-01-01", to: "2030-12-31" },
  source: {
    title: "Fictional test fixture",
    url: "https://www.skatteverket.se/",
    readOn: "2030-01-15",
  },
};

describe("validateFigures", () => {
  it("accepts a well-formed figure", () => {
    expect(validateFigures(2030, [valid])).toEqual([]);
  });

  it("rejects duplicate ids", () => {
    expect(validateFigures(2030, [valid, valid])).toEqual([
      'figure "test.fictional_figure": duplicate id',
    ]);
  });

  it("rejects values that are not decimal strings", () => {
    for (const value of ["12,34", "1e3", "", "abc"]) {
      expect(validateFigures(2030, [{ ...valid, value }])).toHaveLength(1);
    }
  });

  it("rejects an appliesTo that does not cover the folder's year", () => {
    const wrongYear = { ...valid, appliesTo: { from: "2029-01-01", to: "2029-12-31" } };
    expect(validateFigures(2030, [wrongYear]).join()).toMatch(/whole income year 2030/);
    const partial = { ...valid, appliesTo: { from: "2030-07-01", to: "2030-12-31" } };
    expect(validateFigures(2030, [partial]).join()).toMatch(/whole income year/);
  });

  it("rejects impossible dates", () => {
    const bad = { ...valid, source: { ...valid.source, readOn: "2030-02-30" } };
    expect(validateFigures(2030, [bad]).join()).toMatch(/readOn is not a date/);
  });

  it("rejects bad ids and empty tables", () => {
    const table: Figure = { ...valid, kind: "table", id: "Kommunal-Skatt", values: {} };
    const problems = validateFigures(2030, [table]);
    expect(problems.join()).toMatch(/id must be/);
    expect(problems.join()).toMatch(/table has no values/);
  });
});

describe("isAcceptedUrl", () => {
  it("accepts official domains and their subdomains over https", () => {
    expect(isAcceptedUrl("https://www.skatteverket.se/privat")).toBe(true);
    expect(isAcceptedUrl("https://pensionsmyndigheten.se/x")).toBe(true);
  });

  it("rejects http, look-alike domains and other sites", () => {
    expect(isAcceptedUrl("http://www.skatteverket.se/")).toBe(false);
    expect(isAcceptedUrl("https://skatteverket.se.example.com/")).toBe(false);
    expect(isAcceptedUrl("https://notskatteverket.se/")).toBe(false);
    expect(isAcceptedUrl("https://www.example.com/")).toBe(false);
    expect(isAcceptedUrl("not a url")).toBe(false);
  });
});
