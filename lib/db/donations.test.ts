import { describe, expect, it, vi } from "vitest";

vi.mock("./client", () => ({ db: {} }));
const { computeDonationStats, wallName } = await import("./donations");

describe("wallName", () => {
  it("shows first name and last initial only", () => {
    expect(wallName("Ada", "mbuyi")).toBe("Ada M.");
    expect(wallName(" Ada ", "")).toBe("Ada");
  });
});

describe("computeDonationStats", () => {
  const base = { email: "a@x.com", status: "completed", amountCents: 1000, completedAt: "2026-12-01T00:00:00.000Z" };
  it("counts only completed gifts, unique donors and this month", () => {
    const stats = computeDonationStats(
      [
        base,
        { ...base, email: "A@x.com", amountCents: 2500, completedAt: "2026-11-02T00:00:00.000Z" },
        { ...base, email: "b@x.com", status: "payment_failed", amountCents: 9900 },
      ] as never,
      new Date("2026-12-19T00:00:00.000Z")
    );
    expect(stats).toEqual({ totalCents: 3500, count: 2, donors: 1, thisMonthCents: 1000 });
  });
});
