import { describe, expect, it } from "vitest";
import { addMonths, kitPaymentStatus, kitRenewal, legacyDaysUntilRenewal, isIsoDate, kitMonthlyPriceCents, nextBillingPeriod, periodFrom, subscriptionLineDescription } from "./billing";

describe("billing periods", () => {
  it("runs from a day to the day before the same date next month", () => {
    expect(periodFrom("2026-12-18")).toEqual({ start: "2026-12-18", end: "2027-01-17" });
    expect(periodFrom("2027-01-01")).toEqual({ start: "2027-01-01", end: "2027-01-31" });
  });

  it("clamps to the end of shorter months", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
  });

  it("uses the kit's next period start, or today when none is set", () => {
    expect(nextBillingPeriod({ billingPeriodStart: "2027-02-18" }).start).toBe("2027-02-18");
    expect(nextBillingPeriod({ billingPeriodStart: null }, new Date("2027-03-05T10:00:00Z")).start).toBe("2027-03-05");
  });

  it("validates real dates only", () => {
    expect(isIsoDate("2027-02-30")).toBe(false);
    expect(isIsoDate("2027-02-28")).toBe(true);
  });

  it("describes the period in the client's language", () => {
    const period = { start: "2026-12-18", end: "2027-01-17" };
    expect(subscriptionLineDescription("Bureau", period, "fr")).toBe(
      "Abonnement Starlink — Bureau (18 décembre 2026 – 17 janvier 2027)"
    );
    expect(subscriptionLineDescription("", period, "en")).toBe("Starlink subscription (18 December 2026 – 17 January 2027)");
  });
});

describe("kitMonthlyPriceCents", () => {
  const pricing = { residential: 7000, business: 11000, roam: 9000, "250gb": 5000 };
  it("prefers the kit's own price", () => {
    expect(kitMonthlyPriceCents({ subscriptionType: "residential", monthlyPriceCents: 9000 }, pricing)).toBe(9000);
    expect(kitMonthlyPriceCents({ subscriptionType: "business", monthlyPriceCents: null }, pricing)).toBe(11000);
    expect(kitMonthlyPriceCents({ subscriptionType: "business" }, pricing)).toBe(11000);
  });
});

describe("kitRenewal", () => {
  const at = (d: string) => new Date(`${d}T12:00:00Z`);

  it("counts down to the next unpaid period, going negative once overdue", () => {
    const site = { billingPeriodStart: "2027-01-18", subscriptionStartDate: null };
    expect(kitRenewal(site, at("2027-01-11"))).toEqual({ renewsOn: "2027-01-18", daysLeft: 7 });
    expect(kitRenewal(site, at("2027-01-20"))).toEqual({ renewsOn: "2027-01-18", daysLeft: -2 });
  });

  it("falls back to 30-day cycles for kits without a billing period", () => {
    const site = { billingPeriodStart: null, subscriptionStartDate: "2026-01-01T12:00:00.000Z" };
    expect(kitRenewal(site, at("2026-01-24"))).toEqual({ renewsOn: "2026-01-31", daysLeft: 7 });
    expect(kitRenewal(site, at("2026-02-23"))?.daysLeft).toBe(7); // second cycle
  });

  it("is null for a kit that has never started", () => {
    expect(kitRenewal({ billingPeriodStart: null, subscriptionStartDate: null })).toBeNull();
  });
});

describe("legacyDaysUntilRenewal", () => {
  const start = "2026-01-01T12:00:00.000Z";
  const dayOffset = (days: number) => new Date(Date.parse(start) + days * 24 * 60 * 60 * 1000);
  it("cycles every 30 days", () => {
    expect(legacyDaysUntilRenewal(start, dayOffset(0))).toBe(30);
    expect(legacyDaysUntilRenewal(start, dayOffset(23))).toBe(7);
    expect(legacyDaysUntilRenewal(start, dayOffset(30))).toBe(30);
    expect(legacyDaysUntilRenewal(start, dayOffset(-1))).toBeNull();
  });
});

describe("kitPaymentStatus", () => {
  const kit = { billingPeriodStart: "2027-01-18", paymentStatus: "paid" as const };
  const day = (d: string) => new Date(`${d}T10:00:00Z`);

  it("turns overdue the day after the unpaid period starts", () => {
    expect(kitPaymentStatus(kit, day("2027-01-11"))).toBe("paid");
    expect(kitPaymentStatus(kit, day("2027-01-18"))).toBe("paid");
    expect(kitPaymentStatus(kit, day("2027-01-19"))).toBe("overdue");
    expect(kitPaymentStatus({ ...kit, paymentStatus: "pending" }, day("2027-01-19"))).toBe("overdue");
  });

  it("is paid again once the period moves on", () => {
    expect(kitPaymentStatus({ ...kit, billingPeriodStart: "2027-02-18" }, day("2027-01-26"))).toBe("paid");
  });

  it("keeps the saved status for kits without a billing period", () => {
    expect(kitPaymentStatus({ billingPeriodStart: null, paymentStatus: "pending" }, day("2027-01-19"))).toBe("pending");
  });
});
