import { describe, expect, it, vi } from "vitest";

vi.mock("./client", () => ({ db: {} }));
const { isRewardAvailable } = await import("./referrals");

describe("isRewardAvailable", () => {
  it("is available when no payment holds it", () => {
    expect(isRewardAvailable({ reservedPawapayId: null, reservedStatus: null })).toBe(true);
  });

  it("stays available after a failed or rejected payment", () => {
    expect(isRewardAvailable({ reservedPawapayId: "pp-1", reservedStatus: "FAILED" })).toBe(true);
    expect(isRewardAvailable({ reservedPawapayId: "pp-1", reservedStatus: "REJECTED" })).toBe(true);
  });

  it("is held while a payment is still in progress", () => {
    expect(isRewardAvailable({ reservedPawapayId: "pp-1", reservedStatus: "ACCEPTED" })).toBe(false);
  });

  it("is not offered again once the payment completed", () => {
    expect(isRewardAvailable({ reservedPawapayId: "pp-1", reservedStatus: "COMPLETED" })).toBe(false);
  });
});
