import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetSecurityWarnings, warnSecurityDegraded } from "./security-warnings";

describe("warnSecurityDegraded", () => {
  let spy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    resetSecurityWarnings();
    spy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    spy.mockRestore();
    vi.unstubAllEnvs();
  });

  it("logs once per key in production", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    warnSecurityDegraded("rate-limit", "no upstash");
    warnSecurityDegraded("rate-limit", "no upstash");
    warnSecurityDegraded("turnstile", "no secret");
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenCalledWith("SECURITY WARNING [rate-limit]: no upstash");
  });

  it("stays silent outside production", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    warnSecurityDegraded("rate-limit", "no upstash");
    vi.stubEnv("VERCEL_ENV", undefined);
    warnSecurityDegraded("rate-limit", "no upstash");
    expect(spy).not.toHaveBeenCalled();
  });
});
