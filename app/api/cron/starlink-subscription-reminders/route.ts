import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/auth/cron";
import { getStarlinkClients, type StarlinkClient, type StarlinkSite } from "@/lib/db/starlink";
import { amountDueForKitCents } from "@/lib/invoices/service";
import { formatLongDate, isIsoDate, kitRenewal } from "@/lib/starlink/billing";
import { sendEmail } from "@/lib/email";
import { SALES_ADDRESS, SALES_FROM } from "@/lib/email/senders";
import { renderBilingualTemplate, renderTemplate } from "@/lib/email/templates";
import { escapeHtml } from "@/lib/email/escape-html";
import { notifyByPhone, type PhoneNotification } from "@/lib/messaging/notify";
import { reportProblem } from "@/lib/problems/report";
import { reportIfJobFails } from "@/lib/problems/cron";
import { BASE_URL } from "@/lib/seo";

const REMINDER_WINDOW_DAYS = 7;

// Days left until renewal → the "please pay" email for that day.
const PAYMENT_EMAILS: Record<number, "starlink_due_today" | "starlink_overdue"> = {
  0: "starlink_due_today",
  [-3]: "starlink_overdue",
};

/**
 * Triggered daily by Vercel Cron (see vercel.json) — not a logged-in admin
 * request, so it's authorized via a shared secret rather than requireRole.
 * Sends a renewal reminder to every Starlink kit exactly 7 days before its
 * paid time runs out: the start of its next unpaid billing period, or for
 * kits without one yet, the legacy 30-day cycle (see kitRenewal). A kit
 * whose next period is already paid has moved on, so it isn't reminded.
 * Kits with a billing period also get an email on the renewal day and
 * another 3 days later while it's unpaid; the old 30-day cycle can't tell
 * whether a kit was paid, so it stops at the first reminder.
 * No "already sent today" tracking (accepted
 * trade-off — see the plan this was built from): a double-triggered run
 * would send a duplicate email that day, but nothing worse.
 */
export async function GET(req: NextRequest) {
  if (!isAuthorizedCronRequest(req.headers)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return reportIfJobFails("Starlink reminders", runJob);
}

async function runJob() {
  const clients = await getStarlinkClients();
  const now = new Date();

  let sent = 0;
  let failed = 0;
  // Sent after every email, so a slow WhatsApp service can't hold those up.
  const phoneNotifications: PhoneNotification[] = [];

  for (const client of clients) {
    for (const site of client.sites) {
      const renewal = kitRenewal(site, now);
      if (!renewal) continue;
      const paymentEmail = isIsoDate(site.billingPeriodStart) ? PAYMENT_EMAILS[renewal.daysLeft] : undefined;
      if (renewal.daysLeft !== REMINDER_WINDOW_DAYS && !paymentEmail) continue;
      // Already cut off, or the client has left: "pay to avoid suspension" makes no sense.
      if (paymentEmail && site.deploymentStatus === "suspended") continue;
      // DD-MM-YYYY, the admin date format the template has always shown.
      const expiryDate = renewal.renewsOn.split("-").reverse().join("-");

      try {
        if (paymentEmail) {
          await sendPaymentEmail(paymentEmail, client, site, renewal.renewsOn, phoneNotifications);
          sent++;
          continue;
        }
        phoneNotifications.push({
          phone: client.phone,
          owner: { starlinkClientId: client.id },
          template: "starlink_reminder_text",
          dedupeKey: `reminder:${site.id}:${renewal.renewsOn}`,
          vars: (locale) => ({
            clientName: client.name,
            siteName: site.siteName,
            dueDate: formatLongDate(renewal.renewsOn, locale),
          }),
        });
        const clientName = escapeHtml(client.name);
        const siteName = escapeHtml(site.siteName);
        const { subject, html } = await renderBilingualTemplate(
          "starlink_reminder",
          { clientName, siteName, expiryDate },
          { clientName, siteName, expiryDate }
        );
        await sendEmail({ to: client.email, subject, html });
        sent++;
      } catch (err) {
        console.error(`Failed to send subscription reminder for site ${site.id}:`, err);
        await reportProblem({
          key: `reminder:${site.id}:${renewal.renewsOn}:${paymentEmail ?? "upcoming"}`,
          severity: "daily",
          title: "A Starlink renewal reminder couldn't be sent",
          details: `Client ID ${client.clientId}, renews on ${expiryDate}. It isn't sent again automatically: remind them by hand.`,
          link: "/admin/starlink",
        });
        failed++;
      }
    }
  }

  for (const notification of phoneNotifications) await notifyByPhone(notification);

  return NextResponse.json({ ok: true, sent, failed });
}

function formatDollars(cents: number, locale: "fr" | "en"): string {
  return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", {
    style: "currency",
    currency: "USD",
    currencyDisplay: "narrowSymbol",
  }).format(cents / 100);
}

async function sendPaymentEmail(
  template: "starlink_due_today" | "starlink_overdue",
  client: StarlinkClient,
  site: StarlinkSite,
  dueOn: string,
  phoneNotifications: PhoneNotification[]
): Promise<void> {
  const locale = client.locale ?? "fr";
  // The open invoice's total if there is one, otherwise the kit's price:
  // the same amount the client's Pay button charges.
  const amountCents = await amountDueForKitCents(site.id, site);
  if (!(amountCents > 0)) throw new Error(`No price set for site ${site.id}`);

  phoneNotifications.push({
    phone: client.phone,
    owner: { starlinkClientId: client.id },
    template: `${template}_text`,
    dedupeKey: `${template}:${site.id}:${dueOn}`,
    urgent: true,
    vars: (language) => ({
      siteName: site.siteName,
      amount: formatDollars(amountCents, language),
      payUrl: `${BASE_URL}/admin/login`,
    }),
  });

  const vars = {
    clientName: client.name,
    siteName: site.siteName,
    dueDate: formatLongDate(dueOn, locale),
    amount: formatDollars(amountCents, locale),
    payUrl: `${BASE_URL}/admin/login`,
  };
  // The subject is plain text, so only the body gets escaped names.
  const [{ subject }, { html }] = await Promise.all([
    renderTemplate(template, locale, vars),
    renderTemplate(template, locale, {
      ...vars,
      clientName: escapeHtml(vars.clientName),
      siteName: escapeHtml(vars.siteName),
    }),
  ]);
  await sendEmail({ to: client.email, from: SALES_FROM, replyTo: SALES_ADDRESS, subject, html });
}
