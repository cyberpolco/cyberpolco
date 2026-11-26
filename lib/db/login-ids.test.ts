import { describe, it, expect } from "vitest";
import { formatLoginId } from "./login-ids";

describe("formatLoginId", () => {
  it("pads the sequence to three digits and appends the two-digit year", () => {
    expect(formatLoginId("ac", 1, 2026)).toBe("cpcac00126@cyberpolco.com");
    expect(formatLoginId("sl", 42, 2025)).toBe("cpcsl04225@cyberpolco.com");
  });

  it("keeps growing past 999 instead of wrapping", () => {
    expect(formatLoginId("ac", 1000, 2026)).toBe("cpcac100026@cyberpolco.com");
  });
});
