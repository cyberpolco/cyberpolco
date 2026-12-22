import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/auth/cron";
import { getStarlinkClients } from "@/lib/db/starlink";
import { kitRenewal } from "@/lib/starlink/billing";
import { sendEmail } from "@/lib/email";
import { renderBilingualTemplate } from "@/lib/email/templates";
import { escapeHtml } from "@/lib/email/escape-html";
import { reportProblem } from "@/lib/problems/report";
import { reportIfJobFails } from "@/lib/problems/cron";

const REMINDER_WINDOW_DAYS = 7;

/**
 * Triggered daily by Vercel Cron (see vercel.json) — not a logged-in admin
 * request, so it's authorized via a shared secret rather than requireRole.
 * Sends a renewal reminder to every Starlink kit exactly 7 days before its
 * paid time runs out: the start of its next unpaid billing period, or for
 * kits without one yet, the legacy 30-day cycle (see kitRenewal). A kit
 * whose next period is already paid has moved on, so it isn't reminded.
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

  for (const client of clients) {
    for (const site of client.sites) {
      const renewal = kitRenewal(site, now);
      if (renewal?.daysLeft !== REMINDER_WINDOW_DAYS) continue;
      // DD-MM-YYYY, the admin date format the template has always shown.
      const expiryDate = renewal.renewsOn.split("-").reverse().join("-");

      try {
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
          key: `reminder:${site.id}:${renewal.renewsOn}`,
          severity: "daily",
          title: "A Starlink renewal reminder couldn't be sent",
          details: `Client ID ${client.clientId}, renews on ${expiryDate}. It isn't sent again automatically: remind them by hand.`,
          link: "/admin/starlink",
        });
        failed++;
      }
    }
  }

  return NextResponse.json({ ok: true, sent, failed });
}
