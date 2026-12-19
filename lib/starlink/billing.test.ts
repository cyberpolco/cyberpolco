import { describe, expect, it } from "vitest";
import { addMonths, isIsoDate, kitMonthlyPriceCents, nextBillingPeriod, periodFrom, subscriptionLineDescription } from "./billing";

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
