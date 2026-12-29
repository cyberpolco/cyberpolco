import { expect, it } from "vitest";
import {
  formatDate, formatDateTime, fromDatetimeLocalValue, siteDay, SITE_TIME_ZONE, startOfSiteDay, toDatetimeLocalValue,
} from "./date-format";

it("reads and shows typed times as Kinshasa time", () => {
  expect(fromDatetimeLocalValue("2027-01-04T14:00")).toBe("2027-01-04T13:00:00.000Z");
  expect(toDatetimeLocalValue("2027-01-04T13:00:00.000Z")).toBe("2027-01-04T14:00");
  expect(formatDateTime("2027-01-04T13:00:00.000Z")).toBe("04-01-2027 14:00");
  expect([fromDatetimeLocalValue(""), toDatetimeLocalValue(null)]).toEqual([null, ""]);
});

it("starts the day at midnight in Kinshasa", () => {
  expect(siteDay("2026-12-31T22:59:00.000Z")).toBe("2026-12-31");
  expect(siteDay("2026-12-31T23:00:00.000Z")).toBe("2027-01-01");
  expect(startOfSiteDay("2027-01-01")).toBe("2026-12-31T23:00:00.000Z");
});

it("keeps plain dates as they are", () => {
  expect(formatDate("2026-12-18")).toBe("18-12-2026");
});

it("agrees with the time zone's own rules, winter and summer", () => {
  for (const iso of ["2026-01-15T23:30:00.000Z", "2026-07-15T23:30:00.000Z"]) {
    const official = new Intl.DateTimeFormat("sv-SE", { timeZone: SITE_TIME_ZONE, dateStyle: "short", timeStyle: "short" });
    expect(toDatetimeLocalValue(iso)).toBe(official.format(new Date(iso)).replace(" ", "T"));
  }
});
