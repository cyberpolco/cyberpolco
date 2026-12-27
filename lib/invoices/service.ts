// Creating, storing, emailing and settling Starlink invoices. The pure
// pieces (PDF layout, input checks, period maths) live next door; this file
// is where they meet the database, Blob storage and email.
import { putPrivateFile } from "@/lib/files/private-store";
import { getStarlinkClientById, saveStarlinkClient, getStarlinkClientBySiteId, type StarlinkClient } from "@/lib/db/starlink";
import {
  claimInvoicePaid,
  getInvoiceByPawapayTransactionId,
  getOpenSubscriptionInvoice,
  insertInvoice,
  nextInvoiceNumber,
  updateInvoice,
  type StarlinkInvoice,
} from "@/lib/db/starlink-invoices";
import { getSettings } from "@/lib/db/settings";
import { notifyByPhone } from "@/lib/messaging/notify";
import { sendEmail } from "@/lib/email";
import { renderTemplate } from "@/lib/email/templates";
import { escapeHtml } from "@/lib/email/escape-html";
import { BASE_URL } from "@/lib/seo";
import {
  formatLongDate,
  isIsoDate,
  kitMonthlyPriceCents,
  nextBillingPeriod,
  nextPeriodStart,
  subscriptionLineDescription,
  todayIso,
} from "@/lib/starlink/billing";
import { buildInvoicePdf, formatMoneyCents } from "./pdf";
import type { InvoiceDraft } from "./input";

// Invoices go out from (and are answered at) sales@, an alias of info@.
import { SALES_FROM, SALES_ADDRESS } from "@/lib/email/senders";

type PdfFields = Pick<
  StarlinkInvoice,
  "invoiceNumber" | "locale" | "proforma" | "issueDate" | "dueDate" | "lines" | "currency" | "status" | "paidAt" | "note"
>;

export function invoicePdf(invoice: PdfFields, client: Pick<StarlinkClient, "name" | "address" | "email" | "phone">) {
  return buildInvoicePdf({
    ...invoice,
    to: { name: client.name, address: client.address ?? "", email: client.email, phone: client.phone },
  });
}

// Stored under the invoice's random id, not its number, so one
// client's file address can't be guessed from another's.
async function storePdf(invoice: StarlinkInvoice, bytes: Uint8Array): Promise<StarlinkInvoice> {
  const fileUrl = await putPrivateFile(`invoices/${invoice.id}.pdf`, Buffer.from(bytes), {
    contentType: "application/pdf",
    allowOverwrite: true,
  });
  return updateInvoice(invoice.id, { fileUrl, fileName: `${invoice.invoiceNumber}.pdf` });
}

/** One line summarising what the invoice is for, for the email. */
function summary(invoice: Pick<StarlinkInvoice, "lines" | "locale">): string {
  const [first, ...rest] = invoice.lines;
  if (!first) return "";
  if (rest.length === 0) return first.description;
  const more = invoice.locale === "fr" ? `et ${rest.length} autre(s) ligne(s)` : `and ${rest.length} more line(s)`;
  return `${first.description} ${more}`;
}

/** The email that goes with an invoice, from the editable templates. */
export async function renderInvoiceEmail(
  invoice: Pick<StarlinkInvoice, "invoiceNumber" | "locale" | "lines" | "totalCents" | "currency" | "dueDate" | "status" | "proforma">,
  client: Pick<StarlinkClient, "name">
): Promise<{ subject: string; html: string }> {
  const key = invoice.proforma ? "starlink_proforma" : invoice.status === "paid" ? "starlink_invoice_paid" : "starlink_invoice";
  return renderTemplate(key, invoice.locale, {
    clientName: escapeHtml(client.name),
    invoiceNumber: escapeHtml(invoice.invoiceNumber),
    invoiceSummary: escapeHtml(summary(invoice)),
    amount: escapeHtml(formatMoneyCents(invoice.totalCents, invoice.currency, invoice.locale)),
    dueDate: escapeHtml(formatLongDate(invoice.dueDate, invoice.locale)),
    payUrl: `${BASE_URL}/admin/login`,
  });
}

export async function emailInvoice(
  invoice: StarlinkInvoice,
  client: StarlinkClient,
  pdfBytes: Uint8Array,
  email: { subject: string; html: string }
): Promise<StarlinkInvoice> {
  await sendEmail({
    to: client.email,
    from: SALES_FROM,
    replyTo: SALES_ADDRESS,
    subject: email.subject,
    html: email.html,
    attachments: [{ filename: `${invoice.invoiceNumber}.pdf`, content: Buffer.from(pdfBytes).toString("base64") }],
  });
  // Only once the email is out: the message says the PDF is in it.
  if (invoice.status === "unpaid" && !invoice.proforma) {
    await notifyByPhone({
      phone: client.phone,
      owner: { starlinkClientId: client.id },
      template: "starlink_invoice_text",
      dedupeKey: `invoice:${invoice.id}`,
      vars: (locale) => ({
        clientName: client.name,
        invoiceNumber: invoice.invoiceNumber,
        amount: formatMoneyCents(invoice.totalCents, invoice.currency, locale),
        dueDate: formatLongDate(invoice.dueDate, locale),
        payUrl: `${BASE_URL}/admin/login`,
      }),
    });
  }
  return updateInvoice(invoice.id, { sentAt: new Date().toISOString(), sentTo: client.email });
}

/**
 * A subscription period was paid: the kit's next period starts the day
 * after it ends (never moving backwards if an older period is paid late),
 * and the kit shows as paid for the period.
 */
async function advanceKitPeriod(invoice: StarlinkInvoice): Promise<void> {
  if (invoice.kind !== "subscription" || !invoice.siteId || !invoice.periodStart || !invoice.periodEnd) return;
  const client = await getStarlinkClientById(invoice.clientId);
  const site = client?.sites.find((s) => s.id === invoice.siteId);
  if (!client || !site) return;
  const next = nextPeriodStart(invoice.periodEnd);
  const current = isIsoDate(site.billingPeriodStart) ? site.billingPeriodStart : null;
  if (current && current >= next) return;
  const sites = client.sites.map((s) =>
    s.id === site.id
      ? {
          ...s,
          billingPeriodStart: next,
          paymentStatus: "paid" as const,
          // Keeps the existing reminder/"Pay" window in step with the period.
          subscriptionStartDate: `${invoice.periodStart}T00:00:00.000Z`,
        }
      : s
  );
  await saveStarlinkClient({ ...client, sites });
}

/** Numbers, renders, stores and records a new invoice. Doesn't email it. */
export async function issueInvoice(
  draft: InvoiceDraft,
  client: StarlinkClient,
  actorId: string | null,
  extra: { pawapayTransactionId?: string; paymentNote?: string } = {}
): Promise<{ invoice: StarlinkInvoice; pdfBytes: Uint8Array }> {
  const now = new Date().toISOString();
  const paid = draft.markPaid || Boolean(extra.pawapayTransactionId);
  let invoice = await insertInvoice({
    id: crypto.randomUUID(),
    invoiceNumber: await nextInvoiceNumber(),
    kind: draft.kind,
    proforma: draft.proforma,
    clientId: client.id,
    siteId: draft.siteId,
    locale: draft.locale,
    issueDate: draft.issueDate,
    dueDate: draft.dueDate,
    periodStart: draft.periodStart,
    periodEnd: draft.periodEnd,
    lines: draft.lines,
    totalCents: draft.totalCents,
    currency: "USD",
    status: paid ? "paid" : "unpaid",
    paidAt: paid ? now : null,
    paymentNote: extra.paymentNote ?? draft.paymentNote,
    pawapayTransactionId: extra.pawapayTransactionId ?? null,
    note: draft.note,
    createdAt: now,
    createdBy: actorId,
  });
  const pdfBytes = await invoicePdf(invoice, client);
  invoice = await storePdf(invoice, pdfBytes);
  if (paid) await advanceKitPeriod(invoice);
  return { invoice, pdfBytes };
}

/**
 * Staff recording a payment (e.g. M-Pesa) on an unpaid invoice: the PDF is
 * re-rendered with the balance at zero under the same number, and the kit's
 * period moves on. Returns undefined if it was no longer unpaid.
 */
export async function markInvoicePaid(
  invoiceId: string,
  paymentNote: string | null,
  pawapayTransactionId: string | null = null
): Promise<{ invoice: StarlinkInvoice; client: StarlinkClient; pdfBytes: Uint8Array } | undefined> {
  const claimed = await claimInvoicePaid(invoiceId, {
    paidAt: new Date().toISOString(),
    paymentNote,
    pawapayTransactionId,
  });
  if (!claimed) return undefined;
  const client = await getStarlinkClientById(claimed.clientId);
  if (!client) return undefined;
  const pdfBytes = await invoicePdf(claimed, client);
  const invoice = await storePdf(claimed, pdfBytes);
  await advanceKitPeriod(invoice);
  return { invoice, client, pdfBytes };
}

/** Amount the client's "Pay" button charges for a kit right now. */
export async function amountDueForKitCents(siteId: string, site: Parameters<typeof kitMonthlyPriceCents>[0]): Promise<number> {
  const open = await getOpenSubscriptionInvoice(siteId);
  if (open) return open.totalCents;
  return kitMonthlyPriceCents(site, (await getSettings()).starlinkPricing);
}

/**
 * A mobile money renewal for a kit completed. Settles the kit's open invoice
 * when it's for this amount, otherwise records a paid invoice for the kit's
 * next period — either way exactly once per deposit (the deposit id is
 * unique on invoices), so the period can't advance twice when PawaPay's
 * webhook and the status poll both report the same payment.
 */
export async function applyStarlinkDepositPayment(transaction: {
  id: string;
  pawapayId: string;
  referenceId: string | null;
  amount: string;
  currency: string;
}): Promise<void> {
  if (!transaction.referenceId) return;
  if (await getInvoiceByPawapayTransactionId(transaction.id)) return;
  const note = `Mobile money (PawaPay ${transaction.pawapayId})`;
  const amountCents = Math.round(Number(transaction.amount) * 100);

  const open = await getOpenSubscriptionInvoice(transaction.referenceId);
  if (open && open.totalCents === amountCents) {
    await markInvoicePaid(open.id, note, transaction.id);
    return;
  }

  const client = await getStarlinkClientBySiteId(transaction.referenceId);
  const site = client?.sites.find((s) => s.id === transaction.referenceId);
  if (!client || !site) return;
  const period = nextBillingPeriod(site);
  const today = todayIso();
  try {
    await issueInvoice(
      {
        clientId: client.id,
        siteId: site.id,
        kind: "subscription",
        proforma: false,
        locale: client.locale ?? "fr",
        issueDate: today,
        dueDate: today,
        periodStart: period.start,
        periodEnd: period.end,
        lines: [
          {
            description: subscriptionLineDescription(site.siteName, period, client.locale ?? "fr"),
            quantity: 1,
            rateCents: amountCents,
          },
        ],
        totalCents: amountCents,
        note: null,
        markPaid: true,
        paymentNote: note,
      },
      client,
      null,
      { pawapayTransactionId: transaction.id, paymentNote: note }
    );
  } catch (err) {
    // Unique violation: the other notification path got here first.
    if (await getInvoiceByPawapayTransactionId(transaction.id)) return;
    throw err;
  }
}
