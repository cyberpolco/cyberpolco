"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity/log";
import { requireRole } from "@/lib/auth/rbac";
import { getStarlinkClientById, type StarlinkClient } from "@/lib/db/starlink";
import { getInvoiceById, updateInvoice } from "@/lib/db/starlink-invoices";
import { parseInvoiceDraft, type InvoiceDraft } from "@/lib/invoices/input";
import { emailInvoice, invoicePdf, issueInvoice, markInvoicePaid, renderInvoiceEmail } from "@/lib/invoices/service";
import { reportProblem } from "@/lib/problems/report";

type Fail = { ok: false; message: string };
const STAFF = ["super_admin", "technician"] as const;

function refresh(clientId: string) {
  revalidatePath(`/admin/starlink/${clientId}/edit`);
  revalidatePath("/admin/starlink/my-info");
}

async function loadDraft(raw: unknown): Promise<Fail | { ok: true; draft: InvoiceDraft; client: StarlinkClient }> {
  const parsed = parseInvoiceDraft(raw);
  if (!parsed.ok) return parsed;
  const client = await getStarlinkClientById(parsed.draft.clientId);
  if (!client) return { ok: false, message: "Client not found." };
  if (parsed.draft.siteId && !client.sites.some((s) => s.id === parsed.draft.siteId)) {
    return { ok: false, message: "That kit doesn't belong to this client." };
  }
  if (!client.email) return { ok: false, message: "This client has no email address." };
  return { ok: true, draft: parsed.draft, client };
}

function asPdfFields(draft: InvoiceDraft, invoiceNumber: string) {
  return {
    invoiceNumber,
    locale: draft.locale,
    proforma: draft.proforma,
    issueDate: draft.issueDate,
    dueDate: draft.dueDate,
    lines: draft.lines,
    currency: "USD",
    status: draft.markPaid ? ("paid" as const) : ("unpaid" as const),
    paidAt: draft.markPaid ? new Date().toISOString() : null,
    note: draft.note,
    totalCents: draft.totalCents,
  };
}

/** The PDF and email for the invoice as filled in — nothing is saved or numbered yet. */
export async function previewStarlinkInvoiceAction(
  raw: unknown
): Promise<Fail | { ok: true; pdfBase64: string; subject: string; html: string }> {
  await requireRole([...STAFF]);
  const loaded = await loadDraft(raw);
  if (!loaded.ok) return loaded;
  const placeholder = "INV-CPC-SL-·····";
  const fields = asPdfFields(loaded.draft, placeholder);
  const pdf = await invoicePdf(fields, loaded.client);
  const { subject, html } = await renderInvoiceEmail(fields, loaded.client);
  return { ok: true, pdfBase64: Buffer.from(pdf).toString("base64"), subject, html };
}

async function reportInvoiceEmailFailed(invoiceNumber: string): Promise<void> {
  await reportProblem({
    key: `invoice.email:${invoiceNumber}`,
    severity: "urgent",
    title: "An invoice email couldn't be sent",
    details: `Invoice ${invoiceNumber} is saved but the client didn't get it. Use "Email again" in the client's invoice list.`,
    link: "/admin/starlink",
  });
}

/**
 * Creates the invoice (next INV-CPC-SL number) and, unless `email` is null,
 * emails it from sales@ with the PDF attached. If the email fails the
 * invoice is still saved, so it can be sent again from the list.
 */
export async function sendStarlinkInvoiceAction(
  raw: unknown,
  email: { subject: string; html: string } | null
): Promise<Fail | { ok: true; invoiceNumber: string; emailed: boolean; warning?: string }> {
  const session = await requireRole([...STAFF]);
  const loaded = await loadDraft(raw);
  if (!loaded.ok) return loaded;
  const { draft, client } = loaded;

  if (email) {
    if (!email.subject?.trim() || !email.html?.trim()) return { ok: false, message: "The email needs a subject and a message." };
  }

  const { invoice, pdfBytes } = await issueInvoice(draft, client, session.userId);
  if (draft.markPaid) {
    await logActivity(session, "invoice.marked_paid", { target: invoice.invoiceNumber, details: "Created as paid" });
  }
  refresh(client.id);
  if (!email) return { ok: true, invoiceNumber: invoice.invoiceNumber, emailed: false };

  // The number is only known now, so put it where the preview showed the placeholder.
  const fill = (s: string) => s.replaceAll("INV-CPC-SL-·····", invoice.invoiceNumber);
  try {
    await emailInvoice(invoice, client, pdfBytes, {
      subject: fill(email.subject.trim()).slice(0, 300),
      html: fill(email.html).slice(0, 100_000),
    });
  } catch (err) {
    console.error(`Invoice ${invoice.invoiceNumber} email failed:`, err);
    await reportInvoiceEmailFailed(invoice.invoiceNumber);
    return {
      ok: true,
      invoiceNumber: invoice.invoiceNumber,
      emailed: false,
      warning: `Invoice ${invoice.invoiceNumber} was saved but the email failed. Use "Email again" in the list.`,
    };
  }
  return { ok: true, invoiceNumber: invoice.invoiceNumber, emailed: true };
}

/** Records a payment (e.g. M-Pesa) on an unpaid invoice; optionally emails the paid invoice. */
export async function markStarlinkInvoicePaidAction(
  invoiceId: string,
  paymentNote: string,
  sendPaidInvoice: boolean
): Promise<Fail | { ok: true; emailed: boolean }> {
  const session = await requireRole([...STAFF]);
  const existing = await getInvoiceById(invoiceId);
  if (!existing) return { ok: false, message: "Invoice not found." };
  if (existing.proforma) return { ok: false, message: "A proforma invoice can't be marked paid — send a real invoice instead." };
  const result = await markInvoicePaid(invoiceId, paymentNote.trim().slice(0, 200) || null);
  if (!result) return { ok: false, message: "This invoice is no longer unpaid." };
  await logActivity(session, "invoice.marked_paid", { target: result.invoice.invoiceNumber });
  refresh(result.client.id);
  if (!sendPaidInvoice) return { ok: true, emailed: false };
  try {
    await emailInvoice(result.invoice, result.client, result.pdfBytes, await renderInvoiceEmail(result.invoice, result.client));
  } catch (err) {
    console.error(`Paid invoice ${result.invoice.invoiceNumber} email failed:`, err);
    await reportInvoiceEmailFailed(result.invoice.invoiceNumber);
    return { ok: false, message: "Marked paid, but the email failed. Use \"Email again\"." };
  }
  return { ok: true, emailed: true };
}

/** Sends an existing invoice again (current PDF, default email for its status). */
export async function resendStarlinkInvoiceAction(invoiceId: string): Promise<Fail | { ok: true; to: string }> {
  await requireRole([...STAFF]);
  const invoice = await getInvoiceById(invoiceId);
  if (!invoice || invoice.status === "void") return { ok: false, message: "Invoice not found." };
  const client = await getStarlinkClientById(invoice.clientId);
  if (!client) return { ok: false, message: "Client not found." };
  try {
    const pdfBytes = await invoicePdf(invoice, client);
    await emailInvoice(invoice, client, pdfBytes, await renderInvoiceEmail(invoice, client));
  } catch (err) {
    console.error(`Invoice ${invoice.invoiceNumber} resend failed:`, err);
    await reportInvoiceEmailFailed(invoice.invoiceNumber);
    return { ok: false, message: "The email couldn't be sent. Try again." };
  }
  refresh(client.id);
  return { ok: true, to: client.email };
}

/** Cancels an invoice sent by mistake. Its number stays used; super admins only. */
export async function voidStarlinkInvoiceAction(invoiceId: string): Promise<Fail | { ok: true }> {
  const session = await requireRole(["super_admin"]);
  const invoice = await getInvoiceById(invoiceId);
  if (!invoice) return { ok: false, message: "Invoice not found." };
  if (invoice.status === "paid") return { ok: false, message: "A paid invoice can't be voided." };
  await updateInvoice(invoiceId, { status: "void" });
  await logActivity(session, "invoice.voided", { target: invoice.invoiceNumber });
  refresh(invoice.clientId);
  return { ok: true };
}
