import { BASE_URL } from "@/lib/seo";
import { contactEmails } from "@/lib/content/company";
import { claimDonationThankYou, getDonationById, markDonationCompleted, wallName, type Donation } from "@/lib/db/donations";
import { renderTemplate } from "@/lib/email/templates";
import { sendEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/email/escape-html";
import { sendTextMessage, textMessagingEnabled, toPlainText } from "@/lib/messaging/text-message";
import type { DepositTransaction } from "@/lib/pawapay/reconcile";
import { formatDonationAmount } from "./limits";
import { reportProblem } from "@/lib/problems/report";

const TEAM_INBOXES = [contactEmails.info, contactEmails.alt];

// Donors receive a personal thank-you from the co-founder rather than a
// receipt (company decision 2026-12-19). Sent from his own address so his
// signature (lib/email/signature.ts) closes the letter and replies reach him.
export const DONATION_THANKS_FROM = "Léon M. Atunakou — Cyber PolCo <lam@cyberpolco.com>";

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

  const amount = formatDonationAmount(donation.amountCents);
  await Promise.all([sendDonorEmail(donation, amount), sendTeamAlert(donation, amount), sendDonorText(donation, amount)]);
}

async function sendDonorEmail(donation: Donation, amount: string) {
  try {
    const { subject, html } = await renderTemplate("donation_thanks", donation.locale, {
      firstName: escapeHtml(donation.firstName),
      amount,
      donateUrl: `${BASE_URL}/${donation.locale}/donate`,
    });
    await sendEmail({ from: DONATION_THANKS_FROM, to: donation.email, subject, html });
  } catch (err) {
    console.error(`Failed to email donation thank-you for ${donation.id}:`, err);
    await reportProblem({
      key: `donation.thanks:${donation.id}`,
      severity: "daily",
      title: "A donor didn't get their thank-you email",
      details: `A ${amount} donation. The gift is recorded: thank the donor by hand.`,
      link: "/admin/donations",
    });
  }
}

async function sendTeamAlert(donation: Donation, amount: string) {
  try {
    const { subject, html } = await renderTemplate("donation_notify_team", "en", {
      donorName: escapeHtml(`${donation.firstName} ${donation.lastName}`),
      donorEmail: escapeHtml(donation.email),
      donorPhone: escapeHtml(donation.phone),
      amount,
      donorMessage: donation.message ? escapeHtml(donation.message) : "—",
      wallChoice: donation.showOnWall
        ? `Yes — shown as "${escapeHtml(wallName(donation.firstName, donation.lastName))}"`
        : "No (anonymous)",
    });
    await sendEmail({ to: TEAM_INBOXES, replyTo: donation.email, subject, html });
  } catch (err) {
    console.error(`Failed to send team alert for donation ${donation.id}:`, err);
    await reportProblem({
      key: `donation.team:${donation.id}`,
      severity: "daily",
      title: "You weren't told about a new donation",
      details: `A ${amount} donation came in, but the email to the team failed.`,
      link: "/admin/donations",
    });
  }
}

// Off until a messaging provider is connected — see lib/messaging.
async function sendDonorText(donation: Donation, amount: string) {
  if (!textMessagingEnabled()) return;
  try {
    const { html } = await renderTemplate("donation_thanks_text", donation.locale, {
      firstName: donation.firstName,
      amount,
    });
    const body = toPlainText(html);
    const viaWhatsApp = await sendTextMessage({ to: donation.phone, body, channel: "whatsapp" });
    if (!viaWhatsApp.sent) await sendTextMessage({ to: donation.phone, body, channel: "sms" });
  } catch (err) {
    console.error(`Failed to text donation thank-you for ${donation.id}:`, err);
  }
}
