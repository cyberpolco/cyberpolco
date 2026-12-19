import { describe, expect, it } from "vitest";
import { isSubscriptionPayable } from "./subscription";

// Noon UTC = 14:00 in Mbujimayi, safely inside the same calendar day.
const at = (d: string) => new Date(`${d}T12:00:00Z`);

describe("isSubscriptionPayable", () => {
  it("is payable when the kit has never been paid", () => {
    expect(isSubscriptionPayable({ billingPeriodStart: null, subscriptionStartDate: null }, at("2027-01-10"))).toBe(true);
  });

  describe("with a billing period", () => {
    const site = { billingPeriodStart: "2027-01-18", subscriptionStartDate: "2026-12-18T00:00:00.000Z" };
    it("opens 7 days before the next period starts", () => {
      expect(isSubscriptionPayable(site, at("2027-01-10"))).toBe(false);
      expect(isSubscriptionPayable(site, at("2027-01-11"))).toBe(true);
    });
    it("stays open once overdue", () => {
      expect(isSubscriptionPayable(site, at("2027-01-25"))).toBe(true);
    });
  });

  describe("legacy kits (30 days from the start date)", () => {
    const site = { billingPeriodStart: null, subscriptionStartDate: "2026-01-01T00:00:00.000Z" };
    it("is not payable more than 7 days before renewal", () => {
      expect(isSubscriptionPayable(site, at("2026-01-20"))).toBe(false);
    });
    it("is payable within the last 7 days", () => {
      expect(isSubscriptionPayable(site, at("2026-01-25"))).toBe(true);
    });
  });
});
