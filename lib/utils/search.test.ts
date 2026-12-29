import { describe, expect, it } from "vitest";
import { filterItems, matchesSearch } from "./search";

describe("matchesSearch", () => {
  it("ignores capitals and accents, both ways", () => {
    expect(matchesSearch("leon", "Léon Mbuyi")).toBe(true);
    expect(matchesSearch("LÉON", "leon mbuyi")).toBe(true);
  });

  it("wants every word, in any order", () => {
    expect(matchesSearch("mbuyi leon", "Léon Mbuyi")).toBe(true);
    expect(matchesSearch("leon kabila", "Léon Mbuyi")).toBe(false);
  });

  it("matches everything when empty", () => {
    expect(matchesSearch("", "x")).toBe(true);
    expect(matchesSearch("   ", "x")).toBe(true);
  });
});

describe("filterItems", () => {
  const items = [
    { id: "1", text: "Grace", tags: { status: "open", course: ["a", "b"] } },
    { id: "2", text: "Grace K", tags: { status: "closed", course: ["b"] } },
    { id: "3", text: "Paul" },
  ];
  const ids = (query: string, chosen: Record<string, string>) => [...filterItems(items, query, chosen)];

  it("combines the search with every filter set", () => {
    expect(ids("grace", {})).toEqual(["1", "2"]);
    expect(ids("grace", { status: "closed", course: "" })).toEqual(["2"]);
    expect(ids("", { course: "b", status: "open" })).toEqual(["1"]);
  });

  it("leaves out items without a value for the filter", () => {
    expect(ids("", { status: "open" })).toEqual(["1"]);
    expect(ids("", { status: "" })).toEqual(["1", "2", "3"]);
  });
});
