// Checks what staff filled in on the invoice dialog. Pure, so it's shared by
// the preview and send actions and unit-tested on its own.
import { parseUsdToCents } from "@/lib/content/money";
import { isIsoDate } from "@/lib/starlink/billing";
import type { InvoiceLine } from "@/lib/db/schema";
import { invoiceTotalCents } from "./pdf";

export const MAX_INVOICE_LINES = 10;

export type InvoiceDraftInput = {
  clientId: string;
  siteId: string | null;
  kind: "subscription" | "kit_sale";
  proforma: boolean;
  locale: "fr" | "en";
  issueDate: string;
  dueDate: string;
  periodStart: string;
  periodEnd: string;
  // Rates as typed, in USD ("110" or "110.50").
  lines: { description: string; quantity: string; rate: string }[];
  note: string;
  markPaid: boolean;
  paymentNote: string;
};

export type InvoiceDraft = {
  clientId: string;
  siteId: string | null;
  kind: "subscription" | "kit_sale";
  proforma: boolean;
  locale: "fr" | "en";
  issueDate: string;
  dueDate: string;
  periodStart: string | null;
  periodEnd: string | null;
  lines: InvoiceLine[];
  totalCents: number;
  note: string | null;
  markPaid: boolean;
  paymentNote: string | null;
};

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function parseInvoiceDraft(raw: unknown): { ok: true; draft: InvoiceDraft } | { ok: false; message: string } {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const fail = (message: string) => ({ ok: false as const, message });

  const kind = r.kind === "kit_sale" ? "kit_sale" : "subscription";
  const proforma = r.proforma === true;
  const siteId = str(r.siteId, 100) || null;
  if (kind === "subscription" && !siteId) return fail("Choose the kit this subscription is for.");

  const issueDate = str(r.issueDate, 10);
  const dueDate = str(r.dueDate, 10);
  if (!isIsoDate(issueDate)) return fail("Set the invoice date.");
  if (!isIsoDate(dueDate)) return fail("Set the due date.");
  if (dueDate < issueDate) return fail("The due date can't be before the invoice date.");

  let periodStart: string | null = null;
  let periodEnd: string | null = null;
  if (kind === "subscription") {
    periodStart = str(r.periodStart, 10);
    periodEnd = str(r.periodEnd, 10);
    if (!isIsoDate(periodStart) || !isIsoDate(periodEnd)) return fail("Set the subscription period.");
    if (periodEnd < periodStart) return fail("The period must end after it starts.");
  }

  const rawLines = Array.isArray(r.lines) ? r.lines : [];
  const lines: InvoiceLine[] = [];
  for (const [i, item] of rawLines.entries()) {
    const l = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    const description = str(l.description, 200);
    const qtyText = str(l.quantity, 6);
    const rateText = str(l.rate, 12).replace(",", ".");
    if (!description && !qtyText && !rateText) continue; // an empty row
    if (!description) return fail(`Line ${i + 1}: add a description.`);
    const quantity = Number(qtyText || "1");
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) return fail(`Line ${i + 1}: quantity must be a whole number.`);
    const negative = rateText.startsWith("-");
    const cents = parseUsdToCents(negative ? rateText.slice(1) : rateText);
    if (cents === null) return fail(`Line ${i + 1}: enter the price in USD, e.g. 110 or 110.50.`);
    // A negative rate is a discount line, e.g. "2nd month offered".
    lines.push({ description, quantity, rateCents: negative ? -cents : cents });
  }
  if (lines.length === 0) return fail("Add at least one line.");
  if (lines.length > MAX_INVOICE_LINES) return fail(`An invoice can have at most ${MAX_INVOICE_LINES} lines.`);

  const totalCents = invoiceTotalCents(lines);
  if (totalCents <= 0) return fail("The invoice total must be more than zero.");

  const markPaid = !proforma && r.markPaid === true;
  return {
    ok: true,
    draft: {
      clientId: str(r.clientId, 100),
      siteId,
      kind,
      proforma,
      locale: r.locale === "en" ? "en" : "fr",
      issueDate,
      dueDate,
      periodStart,
      periodEnd,
      lines,
      totalCents,
      note: str(r.note, 600) || null,
      markPaid,
      paymentNote: markPaid ? str(r.paymentNote, 200) || null : null,
    },
  };
}
