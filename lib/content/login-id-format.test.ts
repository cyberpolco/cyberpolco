import { describe, expect, it } from "vitest";
import { isLoginId } from "./login-id-format";

describe("isLoginId", () => {
  it("accepts minted Academy IDs, including past 999 and in any case", () => {
    expect(isLoginId("ac", "cpcac00126@cyberpolco.com")).toBe(true);
    expect(isLoginId("ac", "cpcac100026@cyberpolco.com")).toBe(true);
    expect(isLoginId("ac", " CPCAC00126@CyberPolCo.com ")).toBe(true);
  });

  it("rejects Student IDs, personal emails, Starlink IDs and look-alikes", () => {
    expect(isLoginId("ac", "CPC26J18M003")).toBe(false);
    expect(isLoginId("ac", "ada@example.com")).toBe(false);
    expect(isLoginId("ac", "cpcsl00126@cyberpolco.com")).toBe(false);
    expect(isLoginId("ac", "cpcac0126@cyberpolco.com")).toBe(false);
    expect(isLoginId("ac", "cpcac00126@cyberpolco.com.evil.com")).toBe(false);
    expect(isLoginId("ac", "cpcac00126@gmail.com")).toBe(false);
  });
});
