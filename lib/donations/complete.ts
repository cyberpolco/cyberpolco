import { BASE_URL } from "@/lib/seo";
import { contactEmails } from "@/lib/content/company";
import { claimDonationThankYou, getDonationById, markDonationCompleted, wallName, type Donation } from "@/lib/db/donations";
import { issueDonationReceipt } from "@/lib/receipts/generate";
import { renderTemplate } from "@/lib/email/templates";
import { sendEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/email/escape-html";
import { sendTextMessage, textMessagingEnabled, toPlainText } from "@/lib/messaging/text-message";
import type { DepositTransaction } from "@/lib/pawapay/reconcile";
import { formatDonationAmount } from "./limits";

const TEAM_INBOXES = [contactEmails.info, contactEmails.alt];

function formatDonationDate(iso: string, locale: "fr" | "en"): string {
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lubumbashi",
  }).format(new Date(iso));
}

/**
 * Runs once a donation's PawaPay deposit reaches COMPLETED, from
 * applyDepositOutcome (webhook, status poll, or a manual reconcile). Safe to
 * call repeatedly: only the first caller to claim the thank-you sends it.
 * Each channel fails independently — the gift is already recorded.
 */
export async function completeDonationFromPayment(transaction: DepositTransaction): Promise<void> {
  if (!transaction.referenceId) return;
  await markDonationCompleted(transaction.referenceId);
  if (!(await claimDonationThankYou(transaction.referenceId))) return;

  const donation = await getDonationById(transaction.referenceId);
  if (!donation) return;

  let receipt;
  try {
    receipt = await issueDonationReceipt(transaction);
  } catch (err) {
    console.error(`Failed to issue receipt for donation ${donation.id}:`, err);
  }
  const receiptNumber = receipt?.receiptNumber ?? "—";
  const amount = formatDonationAmount(donation.amountCents);

  await Promise.all([
    sendDonorEmail(donation, amount, receiptNumber, receipt),
    sendTeamAlert(donation, amount, receiptNumber),
    sendDonorText(donation, amount, receiptNumber),
  ]);
}

async function sendDonorEmail(
  donation: Donation,
  amount: string,
  receiptNumber: string,
  receipt: { fileName: string; pdfBytes: Uint8Array } | undefined
) {
  try {
    const { subject, html } = await renderTemplate("donation_thanks", donation.locale, {
      firstName: escapeHtml(donation.firstName),
      amount,
      donationDate: formatDonationDate(donation.completedAt ?? new Date().toISOString(), donation.locale),
      receiptNumber,
      donateUrl: `${BASE_URL}/${donation.locale}/donate`,
    });
    await sendEmail({
      to: donation.email,
      subject,
      html,
      attachments: receipt
        ? [{ filename: receipt.fileName, content: Buffer.from(receipt.pdfBytes).toString("base64") }]
        : undefined,
    });
  } catch (err) {
    console.error(`Failed to email donation thank-you for ${donation.id}:`, err);
  }
}

async function sendTeamAlert(donation: Donation, amount: string, receiptNumber: string) {
  try {
    const { subject, html } = await renderTemplate("donation_notify_team", "en", {
      donorName: escapeHtml(`${donation.firstName} ${donation.lastName}`),
      donorEmail: escapeHtml(donation.email),
      donorPhone: escapeHtml(donation.phone),
      amount,
      receiptNumber,
      donorMessage: donation.message ? escapeHtml(donation.message) : "—",
      wallChoice: donation.showOnWall ? `Yes — shown as "${escapeHtml(wallName(donation.firstName, donation.lastName))}"` : "No (anonymous)",
    });
    await sendEmail({ to: TEAM_INBOXES, replyTo: donation.email, subject, html });
  } catch (err) {
    console.error(`Failed to send team alert for donation ${donation.id}:`, err);
  }
}

// Off until a messaging provider is connected — see lib/messaging.
async function sendDonorText(donation: Donation, amount: string, receiptNumber: string) {
  if (!textMessagingEnabled()) return;
  try {
    const { html } = await renderTemplate("donation_thanks_text", donation.locale, {
      firstName: donation.firstName,
      amount,
      receiptNumber,
    });
    const body = toPlainText(html);
    const viaWhatsApp = await sendTextMessage({ to: donation.phone, body, channel: "whatsapp" });
    if (!viaWhatsApp.sent) await sendTextMessage({ to: donation.phone, body, channel: "sms" });
  } catch (err) {
    console.error(`Failed to text donation thank-you for ${donation.id}:`, err);
  }
}
