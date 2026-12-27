import { getHelpAlertPhones, getTechnicianEmails, getSuperAdminEmails } from "@/lib/db/users";
import { sendTemplatedEmail } from "@/lib/email/templates";
import { escapeHtml } from "@/lib/email/escape-html";
import { notifyByPhone } from "@/lib/messaging/notify";
import { reportProblem } from "@/lib/problems/report";

export async function notifyTechniciansOfHelpRequest(vars: {
  clientName: string;
  clientId: string;
  siteName: string;
  siteId: string;
  requestedAt: string;
}): Promise<void> {
  const [technicianEmails, superAdminEmails] = await Promise.all([getTechnicianEmails(), getSuperAdminEmails()]);
  // Deduplicated in case the same address somehow holds both roles.
  const emails = Array.from(new Set([...technicianEmails, ...superAdminEmails]));
  const safeVars = {
    clientName: escapeHtml(vars.clientName),
    clientId: escapeHtml(vars.clientId),
    siteName: escapeHtml(vars.siteName),
  };

  for (const email of emails) {
    try {
      await sendTemplatedEmail({
        key: "starlink_help_notify_technician",
        to: email,
        locale: "fr",
        vars: safeVars,
      });
    } catch (err) {
      console.error(`Failed to email technician ${email} about help request:`, err);
      await reportProblem({
        key: `help.email:${vars.clientId}`,
        severity: "daily",
        title: "A Starlink help request email couldn't be sent",
        details: `Client ID ${vars.clientId} asked for a technician, but at least one staff member wasn't emailed.`,
        link: "/admin/starlink",
      });
    }
  }

  // Staff who turned WhatsApp on (/admin/my-profile, or their own page under Users).
  for (const phone of await getHelpAlertPhones()) {
    await notifyByPhone({
      phone,
      template: "starlink_help_text",
      dedupeKey: `help:${vars.siteId}:${vars.requestedAt}:${phone}`,
      audience: "staff",
      vars: { clientName: vars.clientName, clientId: vars.clientId, siteName: vars.siteName },
    });
  }
}
