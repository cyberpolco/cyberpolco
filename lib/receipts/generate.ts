import { PDFDocument } from "pdf-lib";
import { put } from "@vercel/blob";
import { getStarlinkClientBySiteId } from "@/lib/db/starlink";
import { getAcademyEnrollmentById, getAcademyCourseById } from "@/lib/db/academy";
import { getAcademyApplicationById, type AcademyApplication } from "@/lib/db/academy-applications";
import { getDonationById } from "@/lib/db/donations";
import { LEARNING_MODE_LABELS } from "@/lib/academy/pricing";
import { STARLINK_OPTION_LABELS } from "@/lib/content/starlink-options";
import {
  createReceipt,
  getReceiptByPawapayTransactionId,
  getReceiptsForReference,
  nextReceiptNumber,
  type Receipt,
} from "@/lib/db/receipts";
import { getPawaPayTransactionsForReference } from "@/lib/db/payments";
import { sendEmail } from "@/lib/email";
import { renderTemplate } from "@/lib/email/templates";
import { escapeHtml } from "@/lib/email/escape-html";
import { COMPANY, GREEN, NAVY, PAGE_LEFT, PAGE_RIGHT, WHITE, addBrandedPage } from "./pdf-kit";
import type { DepositTransaction } from "@/lib/pawapay/reconcile";

type Payer = { name: string; email: string; phone: string };
// note replaces the default "thank you for choosing us" text on the PDF.
type ReceiptContext = { payer: Payer; productLabel: string; note?: string };

async function resolveStarlinkContext(siteId: string): Promise<ReceiptContext | undefined> {
  const client = await getStarlinkClientBySiteId(siteId);
  const site = client?.sites.find((s) => s.id === siteId);
  if (!client || !site) return undefined;
  const plan = STARLINK_OPTION_LABELS.subscriptionType[site.subscriptionType] ?? "Starlink";
  return {
    payer: { name: client.name, email: client.email, phone: client.phone },
    productLabel: `Starlink subscription (${plan}) — ${site.siteName}`,
  };
}

async function resolveAcademyContext(enrollmentId: string): Promise<ReceiptContext | undefined> {
  const enrollment = await getAcademyEnrollmentById(enrollmentId);
  if (!enrollment) return undefined;
  const course = await getAcademyCourseById(enrollment.courseId);
  const title = course?.en.title ?? "Academy enrollment";
  return {
    payer: { name: enrollment.studentName, email: enrollment.email, phone: enrollment.phone },
    productLabel: enrollment.learningMode ? `${title} — ${LEARNING_MODE_LABELS[enrollment.learningMode]}` : title,
  };
}

async function resolveAcademyRegistrationContext(applicationId: string): Promise<ReceiptContext | undefined> {
  const application = await getAcademyApplicationById(applicationId);
  if (!application) return undefined;
  return {
    payer: {
      name: `${application.firstName} ${application.lastName}`.trim(),
      email: application.email,
      phone: application.phone,
    },
    productLabel: "Cyber PolCo Academy — registration fee",
  };
}

export const DONATION_NOTE =
  "Thank you for your generous donation to Cyber PolCo. Your support helps us protect people and organisations online, " +
  "raise awareness of digital risks and train tomorrow's talent in DR Congo, Namibia and beyond. This donation is final " +
  "and non-refundable, except in the case of a duplicate or incorrect payment.";

async function resolveDonationContext(donationId: string): Promise<ReceiptContext | undefined> {
  const donation = await getDonationById(donationId);
  if (!donation) return undefined;
  return {
    payer: {
      name: `${donation.firstName} ${donation.lastName}`.trim(),
      email: donation.email,
      phone: donation.phone,
    },
    productLabel: "Donation to Cyber PolCo — general support of our mission",
    note: DONATION_NOTE,
  };
}

const RESOLVERS: Record<NonNullable<DepositTransaction["referenceType"]>, (id: string) => Promise<ReceiptContext | undefined>> = {
  starlink_subscription: resolveStarlinkContext,
  academy_fee: resolveAcademyContext,
  academy_registration: resolveAcademyRegistrationContext,
  donation: resolveDonationContext,
};

const NOTE =
  "Thank you for choosing Cyber PolCo. We sincerely appreciate your trust and confidence in our services/products. " +
  "Your support is invaluable to us, and it is always a pleasure to serve clients like you.";

function formatMoney(amount: string, currency: string): string {
  return `${currency} ${Number(amount).toFixed(2)}`;
}

function formatReceiptDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Lubumbashi",
  }).format(date);
}

// What a receipt needs to know about the payment itself. pawapayId is null
// for a payment recorded by staff (e.g. a registration approved after a
// cash payment), which has no PawaPay transaction behind it.
export type ReceiptPayment = { pawapayId: string | null; amount: string; currency: string };

// One-page A4 receipt modelled on the company's Invoicely invoice layout,
// adapted for a payment that has already gone through: balance is always
// zero and the PawaPay transaction ID stands in for payment instructions.
// Kept free of DB/network calls so it can be tested and previewed in
// isolation, unlike the resolve/generate functions around it.
export async function buildReceiptPdf(input: {
  receiptNumber: string;
  transaction: ReceiptPayment;
  payer: Payer;
  productLabel: string;
  paidAt: Date;
  note?: string;
}): Promise<Uint8Array> {
  const { receiptNumber, transaction, payer, productLabel, paidAt, note = NOTE } = input;
  const doc = await PDFDocument.create();
  doc.setTitle(`Receipt ${receiptNumber}`);
  doc.setAuthor(COMPANY.name);
  const { font, bold, logo, page, text, rule, wrap, footer } = await addBrandedPage(doc);

  const left = PAGE_LEFT;
  const right = PAGE_RIGHT;
  const amount = formatMoney(transaction.amount, transaction.currency);

  // Title + PAID badge + logo
  text("Receipt", left, 770, { size: 24, f: bold });
  const badgeX = left + bold.widthOfTextAtSize("Receipt", 24) + 12;
  page.drawRectangle({ x: badgeX, y: 771, width: 44, height: 18, color: GREEN });
  text("PAID", badgeX, 776, { size: 9, f: bold, color: WHITE, align: "center", width: 44 });
  page.drawImage(logo, { x: right - 78, y: 718, width: 78, height: 78 });

  // From block (left) and receipt details (middle column)
  let y = 680;
  text("From", left, y, { f: bold });
  y -= 18;
  for (const line of [COMPANY.name, ...COMPANY.addressLines]) {
    text(line, left, y);
    y -= 11;
  }

  const midX = 230;
  let my = 680;
  for (const [label, value] of [
    ["Receipt No.", receiptNumber],
    ["Date", formatReceiptDate(paidAt)],
    transaction.pawapayId ? ["Transaction ID", transaction.pawapayId] : ["Payment", "Recorded by Cyber PolCo staff"],
  ]) {
    text(label, midX, my, { f: bold });
    text(value, midX, my - 11);
    my -= 30;
  }

  // To block
  y -= 14;
  text("To", left, y, { f: bold });
  y -= 18;
  for (const line of [payer.name, payer.email, payer.phone].filter(Boolean)) {
    text(line, left, y);
    y -= 11;
  }

  // Line items
  const qtyX = 360;
  const rateX = 455;
  y -= 28;
  text("Description", left, y, { f: bold });
  text("Quantity", qtyX, y, { f: bold, align: "right" });
  text("Rate", rateX, y, { f: bold, align: "right" });
  text("Amount", right, y, { f: bold, align: "right" });
  y -= 7;
  rule(y, left, right, 1.5);

  y -= 18;
  const descLines = wrap(productLabel, font, 8.5, qtyX - left - 50);
  descLines.forEach((line, i) => text(line, left, y - i * 11));
  text("1", qtyX, y, { align: "right" });
  text(Number(transaction.amount).toFixed(2), rateX, y, { align: "right" });
  text(amount, right, y, { align: "right" });
  y -= 11 * (descLines.length - 1) + 15;
  rule(y);

  // Totals
  const totalsX = 300;
  const totalRow = (label: string, value: string, isBold = false) => {
    y -= 18;
    text(label, totalsX, y, { f: isBold ? bold : font });
    text(value, right, y, { f: isBold ? bold : font, align: "right" });
    y -= 10;
    rule(y, totalsX - 4);
  };
  totalRow("Sub Total", Number(transaction.amount).toFixed(2));
  totalRow("Total", amount, true);
  totalRow("Paid to Date", amount, true);

  // Balance box
  y -= 8;
  const boxW = right - (totalsX - 4);
  page.drawRectangle({ x: totalsX - 4, y: y - 54, width: boxW, height: 54, borderColor: NAVY, borderWidth: 1.25 });
  page.drawRectangle({ x: totalsX - 4, y: y - 27, width: boxW, height: 27, color: NAVY });
  text("Balance", totalsX - 4, y - 17, { color: WHITE, align: "center", width: boxW });
  text(formatMoney("0", transaction.currency), right - 9, y - 44, { f: bold, align: "right" });
  y -= 80;

  // Note
  text("Note", left, y, { f: bold });
  y -= 18;
  for (const line of wrap(note, font, 8.5, right - left)) {
    text(line, left, y);
    y -= 11;
  }

  footer();
  return doc.save();
}

export type IssuedReceipt = { receiptNumber: string; fileName: string; pdfBytes: Uint8Array };

// Numbers, renders, uploads and records one receipt. Doesn't email it —
// callers decide whether it goes out on its own or inside another email.
async function storeReceipt(input: {
  referenceType: NonNullable<DepositTransaction["referenceType"]>;
  referenceId: string;
  payment: ReceiptPayment & { transactionId: string | null };
  context: ReceiptContext;
  blobKey: string;
}): Promise<IssuedReceipt> {
  const { referenceType, referenceId, payment, context, blobKey } = input;
  const receiptNumber = await nextReceiptNumber(referenceType);
  const pdfBytes = await buildReceiptPdf({ receiptNumber, transaction: payment, ...context, paidAt: new Date() });
  const fileName = `${receiptNumber}.pdf`;
  // Server-side put(), not the client-upload route (app/api/blob-upload) —
  // this runs on the server with no user-uploaded bytes to authorize/relay.
  const blob = await put(`receipts/${blobKey}.pdf`, Buffer.from(pdfBytes), {
    access: "public",
    contentType: "application/pdf",
    addRandomSuffix: false,
  });

  await createReceipt({
    receiptNumber,
    referenceType,
    referenceId,
    pawapayTransactionId: payment.transactionId,
    source: "auto_generated",
    fileUrl: blob.url,
    fileName,
    amount: payment.amount,
    currency: payment.currency,
    createdBy: null,
  });
  return { receiptNumber, fileName, pdfBytes };
}

async function loadStoredReceipt(receipt: Receipt): Promise<IssuedReceipt | undefined> {
  if (receipt.source !== "auto_generated" || !receipt.receiptNumber) return undefined;
  const res = await fetch(receipt.fileUrl);
  if (!res.ok) return undefined;
  return {
    receiptNumber: receipt.receiptNumber,
    fileName: receipt.fileName ?? `${receipt.receiptNumber}.pdf`,
    pdfBytes: new Uint8Array(await res.arrayBuffer()),
  };
}

// The registration-fee receipt that goes inside a learner's "account
// ready" email (lib/academy/registration.ts), instead of in an email of its
// own. Reuses the receipt if one was already issued — for this PawaPay
// deposit, or for this application — so retries never mint a second number.
// Without a deposit (a super admin approved an application paid in cash),
// the fee on the application is what's receipted.
export async function issueRegistrationReceipt(
  application: AcademyApplication,
  transaction: DepositTransaction | null
): Promise<IssuedReceipt | undefined> {
  // An application approved by hand may still have a completed deposit
  // behind it (activation errored after payment) — receipt that, not cash.
  transaction ??=
    (await getPawaPayTransactionsForReference("academy_registration", application.id)).find(
      (t) => t.status === "COMPLETED"
    ) ?? null;
  const existing = transaction
    ? await getReceiptByPawapayTransactionId(transaction.id)
    : (await getReceiptsForReference("academy_registration", application.id)).find((r) => r.source === "auto_generated");
  if (existing) return loadStoredReceipt(existing);

  const context = await resolveAcademyRegistrationContext(application.id);
  if (!context) return undefined;
  return storeReceipt({
    referenceType: "academy_registration",
    referenceId: application.id,
    payment: transaction
      ? { ...transaction, transactionId: transaction.id }
      : { pawapayId: null, transactionId: null, amount: (application.feeCents / 100).toFixed(2), currency: "USD" },
    context,
    blobKey: transaction ? transaction.id : `registration-${application.id}`,
  });
}

// The donation receipt that goes inside the donor's thank-you email
// (lib/donations/complete.ts). Idempotent per PawaPay deposit, so the
// webhook and the status poll never mint two numbers for one gift.
export async function issueDonationReceipt(transaction: DepositTransaction): Promise<IssuedReceipt | undefined> {
  if (transaction.referenceType !== "donation" || !transaction.referenceId) return undefined;
  const existing = await getReceiptByPawapayTransactionId(transaction.id);
  if (existing) return loadStoredReceipt(existing);

  const context = await resolveDonationContext(transaction.referenceId);
  if (!context) return undefined;
  return storeReceipt({
    referenceType: "donation",
    referenceId: transaction.referenceId,
    payment: { ...transaction, transactionId: transaction.id },
    context,
    blobKey: transaction.id,
  });
}

// Called from applyDepositOutcome (lib/pawapay/reconcile.ts) the moment a
// deposit reaches COMPLETED, regardless of which path noticed first
// (webhook, status-poll fallback, or a manual super_admin reconcile) — all
// three are idempotent here via the pawapayTransactionId check below. For a
// registration the receipt has normally already gone out with the login
// details, so this only fires when activation didn't send them.
export async function generateReceiptForDeposit(transaction: DepositTransaction): Promise<void> {
  if (!transaction.referenceType || !transaction.referenceId) return;
  if (await getReceiptByPawapayTransactionId(transaction.id)) return;

  const context = await RESOLVERS[transaction.referenceType](transaction.referenceId);
  if (!context) return;

  const { receiptNumber, fileName, pdfBytes } = await storeReceipt({
    referenceType: transaction.referenceType,
    referenceId: transaction.referenceId,
    payment: { ...transaction, transactionId: transaction.id },
    context,
    blobKey: transaction.id,
  });

  // The receipt is already saved and visible in the dashboards, so a failed
  // email is logged rather than surfaced — same "nice-to-have" stance as the
  // receipt itself in applyDepositOutcome.
  try {
    const { subject, html } = await renderTemplate("payment_receipt", "en", {
      payerName: escapeHtml(context.payer.name),
      receiptNumber,
      productLabel: escapeHtml(context.productLabel),
      amount: formatMoney(transaction.amount, transaction.currency),
    });
    await sendEmail({
      to: context.payer.email,
      subject,
      html,
      attachments: [{ filename: fileName, content: Buffer.from(pdfBytes).toString("base64") }],
    });
  } catch (err) {
    console.error(`Failed to email receipt ${receiptNumber}:`, err);
  }
}
