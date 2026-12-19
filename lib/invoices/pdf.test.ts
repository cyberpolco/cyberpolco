import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { buildInvoicePdf, formatMoneyCents, invoiceTotalCents } from "./pdf";

describe("invoice PDF", () => {
  it("formats money like the Invoicely invoices", () => {
    expect(formatMoneyCents(124500, "USD", "en")).toBe("USD 1,245.00");
    expect(formatMoneyCents(124500, "USD", "fr")).toBe("USD 1 245,00");
  });

  it("builds a one-page PDF in either language, with accents and dashes", async () => {
    for (const locale of ["fr", "en"] as const) {
      const bytes = await buildInvoicePdf({
        invoiceNumber: "INV-CPC-SL-26000",
        locale,
        proforma: false,
        issueDate: "2026-12-14",
        dueDate: "2026-12-21",
        to: { name: "OCC Mbujimayi", address: "Av/ Fatshi N 43\nMbujimayi, Kasaï-Oriental", email: "a@b.cd", phone: "+243" },
        lines: [{ description: "Abonnement Starlink — Bureau (18 décembre 2026 – 17 janvier 2027)", quantity: 1, rateCents: 9000 }],
        currency: "USD",
        status: "unpaid",
        paidAt: null,
        note: null,
      });
      const doc = await PDFDocument.load(bytes);
      expect(doc.getPageCount()).toBe(1);
    }
  });

  it("totals quantity × rate", () => {
    expect(invoiceTotalCents([{ description: "a", quantity: 2, rateCents: 37500 }, { description: "b", quantity: 1, rateCents: -5000 }])).toBe(70000);
  });
});
