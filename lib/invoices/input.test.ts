import { describe, expect, it } from "vitest";
import { parseInvoiceDraft } from "./input";

const base = {
  clientId: "c1",
  siteId: "s1",
  kind: "subscription",
  locale: "fr",
  issueDate: "2026-12-14",
  dueDate: "2026-12-21",
  periodStart: "2026-12-18",
  periodEnd: "2027-01-17",
  lines: [{ description: "Abonnement Starlink", quantity: "1", rate: "90" }],
};

describe("parseInvoiceDraft", () => {
  it("accepts a renewal and totals it in cents", () => {
    const r = parseInvoiceDraft(base);
    expect(r.ok && r.draft.totalCents).toBe(9000);
    expect(r.ok && r.draft.markPaid).toBe(false);
  });

  it("allows a negative discount line but not a non-positive total", () => {
    const withDiscount = parseInvoiceDraft({
      ...base,
      lines: [...base.lines, { description: "Remise", quantity: "1", rate: "-20" }],
    });
    expect(withDiscount.ok && withDiscount.draft.totalCents).toBe(7000);
    const zero = parseInvoiceDraft({ ...base, lines: [{ description: "x", quantity: "1", rate: "0" }] });
    expect(zero).toEqual({ ok: false, message: "The invoice total must be more than zero." });
  });

  it("requires a kit and period for subscriptions, but not for kit sales", () => {
    expect(parseInvoiceDraft({ ...base, siteId: "" }).ok).toBe(false);
    expect(parseInvoiceDraft({ ...base, periodEnd: "2026-12-01" }).ok).toBe(false);
    const sale = parseInvoiceDraft({ ...base, kind: "kit_sale", siteId: "", periodStart: "", periodEnd: "" });
    expect(sale.ok && sale.draft.periodStart).toBe(null);
  });

  it("skips empty rows and rejects bad prices", () => {
    const r = parseInvoiceDraft({ ...base, lines: [...base.lines, { description: "", quantity: "", rate: "" }] });
    expect(r.ok && r.draft.lines).toHaveLength(1);
    expect(parseInvoiceDraft({ ...base, lines: [{ description: "x", quantity: "1", rate: "abc" }] }).ok).toBe(false);
  });

  it("never marks a proforma paid", () => {
    const r = parseInvoiceDraft({ ...base, kind: "kit_sale", proforma: true, markPaid: true });
    expect(r.ok && r.draft.markPaid).toBe(false);
  });
});
