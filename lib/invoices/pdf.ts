import { PDFDocument, rgb } from "pdf-lib";
import { COMPANY, GREEN, PAGE_LEFT, PAGE_RIGHT, WHITE, addBrandedPage } from "@/lib/receipts/pdf-kit";
import { formatShortDate } from "@/lib/starlink/billing";
import type { InvoiceLine } from "@/lib/db/schema";

const AMBER = rgb(0.9, 0.61, 0.25);
// The balance box colour of the Invoicely invoices.
const BALANCE_GREEN = rgb(0.24, 0.62, 0.47);

// Printed under "Our payment methods" — the same M-Pesa line as on the
// Invoicely invoices, plus paying online from the client's account.
export const PAYMENT_METHODS = {
  fr: ["M-Pesa : +243 82 811 77 10 (LEON ATUNAKOU)", "Mobile money en ligne : www.cyberpolco.com/admin/login (Mon espace Starlink)"],
  en: ["M-Pesa: +243 82 811 77 10 (LEON ATUNAKOU)", "Mobile money online: www.cyberpolco.com/admin/login (My Starlink)"],
};

const NOTE = {
  fr:
    "Merci d'avoir choisi Cyber PolCo. Nous apprécions sincèrement la confiance que vous accordez à nos services et produits. " +
    "Votre soutien nous est précieux, et c'est toujours un plaisir de servir des clients comme vous.",
  en:
    "Thank you for choosing Cyber PolCo. We sincerely appreciate your trust and confidence in our services/products. " +
    "Your support is invaluable to us, and it is always a pleasure to serve clients like you.",
};

const L = {
  fr: {
    invoice: "Facture",
    proforma: "Facture proforma",
    from: "De",
    to: "À",
    number: "N° de facture",
    date: "Date",
    due: "Échéance",
    description: "Description",
    quantity: "Quantité",
    rate: "Taux",
    amount: "Montant",
    subTotal: "Sous-total",
    total: "Total",
    paidToDate: "Payé à ce jour",
    balance: "Solde",
    note: "Remarque",
    methods: "Nos moyens de paiement :",
    paid: "PAYÉE",
    unpaid: "À PAYER",
    paidOn: "Payée le",
  },
  en: {
    invoice: "Invoice",
    proforma: "Proforma Invoice",
    from: "From",
    to: "To",
    number: "Invoice No.",
    date: "Date",
    due: "Invoice Due",
    description: "Description",
    quantity: "Quantity",
    rate: "Rate",
    amount: "Amount",
    subTotal: "Sub Total",
    total: "Total",
    paidToDate: "Paid to Date",
    balance: "Balance",
    note: "Invoice Note",
    methods: "Our Payment Methods:",
    paid: "PAID",
    unpaid: "DUE",
    paidOn: "Paid on",
  },
};

export function formatMoneyCents(cents: number, currency: string, locale: "fr" | "en"): string {
  const n = new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(cents / 100)
    // pdf-lib's standard fonts have no narrow no-break space (fr-FR's
    // thousands separator); a plain space prints the same.
    .replace(/[\u202f\u00a0]/g, " ");
  return `${currency} ${n}`;
}

function plain(cents: number, locale: "fr" | "en"): string {
  return formatMoneyCents(cents, "", locale).trim();
}

export function invoiceTotalCents(lines: InvoiceLine[]): number {
  return lines.reduce((sum, l) => sum + Math.round(l.quantity * l.rateCents), 0);
}

export type InvoicePdfInput = {
  invoiceNumber: string;
  locale: "fr" | "en";
  proforma: boolean;
  issueDate: string;
  dueDate: string;
  to: { name: string; address: string; email: string; phone: string };
  lines: InvoiceLine[];
  currency: string;
  status: "unpaid" | "paid" | "void";
  paidAt: string | null;
  note: string | null;
};

/**
 * One-page A4 invoice in the Invoicely layout the company used until 2027:
 * From/To, line items, totals, balance box, note and payment methods.
 * French or English throughout. No DB/network calls.
 */
export async function buildInvoicePdf(input: InvoicePdfInput): Promise<Uint8Array> {
  const t = L[input.locale];
  const loc = input.locale;
  const doc = await PDFDocument.create();
  const title = input.proforma ? t.proforma : t.invoice;
  doc.setTitle(`${title} ${input.invoiceNumber}`);
  doc.setAuthor(COMPANY.name);
  const first = await addBrandedPage(doc);
  const { font, bold, logo, page, wrap } = first;
  let { text, rule } = first;
  const left = PAGE_LEFT;
  // Content stays above the letterhead footer; anything that doesn't fit
  // continues on a new page (only long invoices ever need one).
  const BOTTOM = 130;
  const pages = [first];
  let y = 0;
  const ensure = async (space: number) => {
    if (y - space >= BOTTOM) return;
    const next = await addBrandedPage(doc);
    pages.push(next);
    ({ text, rule } = next);
    next.text(`${title} ${input.invoiceNumber} (${pages.length})`, left, 790, { f: next.bold, size: 10 });
    y = 760;
  };
  const right = PAGE_RIGHT;

  const total = invoiceTotalCents(input.lines);
  const paid = input.status === "paid" && !input.proforma ? total : 0;

  // Title + status badge + logo
  text(title, left, 770, { size: 24, f: bold });
  if (!input.proforma && input.status !== "void") {
    const label = input.status === "paid" ? t.paid : t.unpaid;
    const w = bold.widthOfTextAtSize(label, 9) + 16;
    const x = left + bold.widthOfTextAtSize(title, 24) + 12;
    page.drawRectangle({ x, y: 771, width: w, height: 18, color: input.status === "paid" ? GREEN : AMBER });
    text(label, x, 776, { size: 9, f: bold, color: WHITE, align: "center", width: w });
  }
  page.drawImage(logo, { x: right - 78, y: 718, width: 78, height: 78 });

  // From (left) and invoice details (middle)
  y = 680;
  text(t.from, left, y, { f: bold });
  y -= 18;
  for (const line of [COMPANY.name, ...COMPANY.addressLines]) {
    text(line, left, y);
    y -= 11;
  }

  const midX = 230;
  let my = 680;
  const details: [string, string][] = [
    [t.number, input.invoiceNumber],
    [t.date, formatShortDate(input.issueDate, loc)],
    [t.due, formatShortDate(input.dueDate, loc)],
  ];
  if (input.status === "paid" && input.paidAt) details.push([t.paidOn, formatShortDate(input.paidAt.slice(0, 10), loc)]);
  for (const [label, value] of details) {
    text(label, midX, my, { f: bold });
    text(value, midX, my - 11);
    my -= 30;
  }

  // To — under From, as on the Invoicely invoices. A long invoice that
  // wouldn't fit one page that way gets it in a third column instead.
  const qtyX = 360;
  const descWidth = qtyX - left - 50;
  const itemsHeight = 35 + input.lines.reduce((h, l) => h + 18 + 11 * wrap(l.description, font, 8.5, descWidth).length, 0);
  const noteParas = [input.note?.trim(), NOTE[loc]].filter(Boolean) as string[];
  const showMethods = input.status !== "paid" || input.proforma;
  const restHeight =
    153 +
    16 +
    noteParas.flatMap((p) => wrap(p, font, 8.5, right - left)).length * 11 +
    noteParas.length * 4 +
    (showMethods ? 22 + PAYMENT_METHODS[loc].length * 11 : 0);
  const toAll = [input.to.name, ...input.to.address.split(/\r?\n/), input.to.email, input.to.phone]
    .map((l) => l.trim())
    .filter(Boolean);
  const belowY = Math.min(y, my + 18) - 14;
  const belowLines = toAll.flatMap((l) => wrap(l, font, 8.5, right - left)).slice(0, 8);
  const fitsBelow = belowY - 18 - belowLines.length * 11 - itemsHeight - restHeight >= BOTTOM;

  if (fitsBelow) {
    y = belowY;
    text(t.to, left, y, { f: bold });
    y -= 18;
    for (const line of belowLines) {
      text(line, left, y);
      y -= 11;
    }
  } else {
    const toX = 390;
    let ty = 680;
    text(t.to, toX, ty, { f: bold });
    ty -= 18;
    for (const line of toAll.flatMap((l) => wrap(l, font, 8.5, right - toX)).slice(0, 8)) {
      text(line, toX, ty);
      ty -= 11;
    }
    y = Math.min(y, my + 18, ty);
  }

  // Line items
  const rateX = 455;
  y -= 28;
  text(t.description, left, y, { f: bold });
  text(t.quantity, qtyX, y, { f: bold, align: "right" });
  text(t.rate, rateX, y, { f: bold, align: "right" });
  text(t.amount, right, y, { f: bold, align: "right" });
  y -= 7;
  rule(y, left, right, 1.5);

  for (const line of input.lines) {
    const descLines = wrap(line.description, font, 8.5, descWidth);
    await ensure(16 + 11 * descLines.length + 13);
    y -= 16;
    descLines.forEach((l, i) => text(l, left, y - i * 11));
    text(String(line.quantity), qtyX, y, { align: "right" });
    text(plain(line.rateCents, loc), rateX, y, { align: "right" });
    text(formatMoneyCents(Math.round(line.quantity * line.rateCents), input.currency, loc), right, y, { align: "right" });
    y -= 11 * (descLines.length - 1) + 13;
    rule(y);
  }

  // Totals and balance box stay together.
  await ensure(3 * 25 + 8 + 54 + 10);
  const totalsX = 300;
  const totalRow = (label: string, value: string, isBold = false) => {
    y -= 16;
    text(label, totalsX, y, { f: isBold ? bold : font });
    text(value, right, y, { f: isBold ? bold : font, align: "right" });
    y -= 9;
    rule(y, totalsX - 4);
  };
  totalRow(t.subTotal, plain(total, loc));
  totalRow(t.total, formatMoneyCents(total, input.currency, loc), true);
  totalRow(t.paidToDate, formatMoneyCents(paid, input.currency, loc), true);

  // Balance box
  y -= 8;
  const boxW = right - (totalsX - 4);
  const boxPage = pages[pages.length - 1].page;
  boxPage.drawRectangle({ x: totalsX - 4, y: y - 50, width: boxW, height: 50, borderColor: BALANCE_GREEN, borderWidth: 1.25 });
  boxPage.drawRectangle({ x: totalsX - 4, y: y - 25, width: boxW, height: 25, color: BALANCE_GREEN });
  text(t.balance, totalsX - 4, y - 16, { color: WHITE, align: "center", width: boxW });
  text(formatMoneyCents(total - paid, input.currency, loc), right - 9, y - 41, { f: bold, align: "right" });
  y -= 70;

  // Note + payment methods, kept together
  const noteText = noteParas;
  const noteLines = noteText.flatMap((p) => wrap(p, font, 8.5, right - left)).length;
  await ensure(16 + noteLines * 11 + noteText.length * 4 + (showMethods ? 22 + PAYMENT_METHODS[loc].length * 11 : 0));
  text(t.note, left, y, { f: bold });
  y -= 16;
  for (const para of noteText) {
    for (const line of wrap(para, font, 8.5, right - left)) {
      text(line, left, y);
      y -= 11;
    }
    y -= 4;
  }
  if (showMethods) {
    y -= 8;
    text(t.methods, left, y, { f: bold });
    y -= 14;
    for (const line of PAYMENT_METHODS[loc]) {
      text(line, left, y);
      y -= 11;
    }
  }

  for (const p of pages) p.footer();
  return doc.save();
}
