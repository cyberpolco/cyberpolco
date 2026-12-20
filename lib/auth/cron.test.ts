import { afterEach, describe, expect, it, vi } from "vitest";
import { isAuthorizedCronRequest } from "./cron";

const headers = (authorization?: string) => new Headers(authorization ? { authorization } : {});

describe("isAuthorizedCronRequest", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("accepts the exact bearer secret", () => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    expect(isAuthorizedCronRequest(headers("Bearer s3cret"))).toBe(true);
  });

  it("rejects a missing, wrong or differently sized header", () => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    expect(isAuthorizedCronRequest(headers())).toBe(false);
    expect(isAuthorizedCronRequest(headers("Bearer wrong!"))).toBe(false);
    expect(isAuthorizedCronRequest(headers("Bearer s3cret2"))).toBe(false);
    expect(isAuthorizedCronRequest(headers("s3cret"))).toBe(false);
  });

  it("rejects everything when CRON_SECRET is not set", () => {
    vi.stubEnv("CRON_SECRET", undefined);
    expect(isAuthorizedCronRequest(headers("Bearer undefined"))).toBe(false);
    expect(isAuthorizedCronRequest(headers("Bearer "))).toBe(false);
    vi.stubEnv("CRON_SECRET", "");
    expect(isAuthorizedCronRequest(headers("Bearer "))).toBe(false);
  });
});
