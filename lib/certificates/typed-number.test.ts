import { describe, expect, it } from "vitest";
import { caretAfter, dashTypedNumber } from "./typed-number";

describe("dashTypedNumber", () => {
  it("adds each dash as soon as a part is complete", () => {
    let value = "";
    const steps = [..."cpccert267k4qx9"].map((char) => (value = dashTypedNumber(value + char)));
    expect(steps.slice(1, 4)).toEqual(["CP", "CPC-", "CPC-C"]);
    expect(value).toBe("CPC-CERT-26-7K4QX9");
  });

  it("accepts dashes typed by hand, spaces and pasted numbers", () => {
    expect(dashTypedNumber("CPC--")).toBe("CPC-");
    expect(dashTypedNumber(" cpc cert 26 7k4qx9 ")).toBe("CPC-CERT-26-7K4QX9");
    expect(dashTypedNumber("CPC-CERT-26-7K4QX9-2")).toBe("CPC-CERT-26-7K4QX9-2");
  });

  it("lets a dash be deleted", () => {
    expect(dashTypedNumber("CPC", true)).toBe("CPC");
    expect(dashTypedNumber("CPC-CER", true)).toBe("CPC-CER");
  });

  it("stops at the longest possible number", () => {
    expect(dashTypedNumber("A".repeat(40))).toBe("AAA-AAAA-AA-AAAAAA-AA");
    expect(dashTypedNumber("")).toBe("");
  });
});

describe("caretAfter", () => {
  it("keeps the cursor next to what was typed", () => {
    expect(caretAfter("CPC-", "CPC")).toBe(4);
    expect(caretAfter("CPC-CERT-26", "CPC-CE")).toBe(6);
    expect(caretAfter("CPC-CERT-26", "CPC", true)).toBe(3);
  });
});
