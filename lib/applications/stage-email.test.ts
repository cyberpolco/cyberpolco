import { describe, expect, it } from "vitest";
import { EMPTY_DETAILS, compensationText, parseStageDetails, stageEmailVars } from "./stage-email";

const candidate = { name: "Ada <b>Mbuyi</b>", jobTitle: "SOC Analyst" };

describe("parseStageDetails", () => {
  it("requires the interview date, time and link before an email is sent", () => {
    expect(parseStageDetails("interview", { ...EMPTY_DETAILS.interview }, true)).toEqual({
      ok: false,
      message: "Set the interview date.",
    });
    const r = parseStageDetails("interview", { date: "2027-01-11", time: "10:00", format: "online" }, true);
    expect(r).toEqual({ ok: false, message: "Add the meeting link." });
  });

  it("saves incomplete details when moving without an email", () => {
    const r = parseStageDetails("interview", { date: "2027-01-11" }, false);
    expect(r.ok).toBe(true);
  });

  it("checks the share percentage and what it is of for a revenue-share offer", () => {
    const base = { compensationType: "share", startDate: "2027-02-01", respondBy: "2027-01-22" };
    expect(parseStageDetails("offer", { ...base, sharePercent: "150", shareBasis: "x" }, true).ok).toBe(false);
    expect(parseStageDetails("offer", { ...base, sharePercent: "15" }, true).ok).toBe(false);
    expect(parseStageDetails("offer", { ...base, sharePercent: "15", shareBasis: "of revenue" }, true).ok).toBe(true);
  });

  it("ignores unknown option values", () => {
    const r = parseStageDetails("interview", { format: "carrier-pigeon" }, false);
    expect(r.ok && r.details.format).toBe("online");
  });

  it("needs nothing for a rejection", () => {
    expect(parseStageDetails("rejected", {}, true).ok).toBe(true);
  });
});

describe("compensationText", () => {
  const offer = { ...EMPTY_DETAILS.offer, salaryAmount: "1200", salaryCurrency: "USD" as const };
  it("formats a salary per language", () => {
    expect(compensationText(offer, "en")).toBe("1,200 USD per month");
    expect(compensationText({ ...offer, salaryPeriod: "year" }, "fr")).toMatch(/^1\s200 USD par an$/);
  });
  it("formats a revenue share", () => {
    const share = { ...offer, compensationType: "share" as const, sharePercent: "12.5", shareBasis: "of project revenue" };
    expect(compensationText(share, "en")).toBe("12.5% of project revenue");
    expect(compensationText(share, "fr")).toBe("12,5 % of project revenue");
  });
});

describe("stageEmailVars", () => {
  it("escapes what HR and the candidate typed, links URLs, and formats dates", () => {
    const vars = stageEmailVars(
      "interview",
      { date: "2027-01-11", time: "10:00", format: "online", location: "https://meet.example/x?a=1&b=2", message: "Bring <ID>\n\nThanks" },
      "en",
      candidate
    );
    expect(vars.name).toBe("Ada &lt;b&gt;Mbuyi&lt;/b&gt;");
    expect(vars.interviewDate).toBe("Monday, 11 January 2027");
    expect(vars.interviewTime).toBe("10:00 (Kinshasa Time, UTC+1)");
    expect(vars.interviewLocation).toBe('<a href="https://meet.example/x?a=1&amp;b=2">https://meet.example/x?a=1&amp;b=2</a>');
    expect(vars.message).toBe("<p>Bring &lt;ID&gt;</p><p>Thanks</p>");
  });

  it("labels times with the Kinshasa time zone in French too", () => {
    const vars = stageEmailVars(
      "hired",
      { startDate: "2027-02-01", startTime: "08:30", location: "Office", contactPerson: "Léon", message: "" },
      "fr",
      candidate
    );
    expect(vars.startTime).toBe("08:30 (heure de Kinshasa, UTC+1)");
  });

  it("leaves the note empty when HR didn't write one", () => {
    expect(stageEmailVars("rejected", { message: "  " }, "fr", candidate).message).toBe("");
  });
});
