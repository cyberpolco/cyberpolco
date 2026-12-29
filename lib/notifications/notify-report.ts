import { getTechnicianEmails, getSuperAdminEmails } from "@/lib/db/users";
import { sendTemplatedEmail } from "@/lib/email/templates";
import { escapeHtml } from "@/lib/email/escape-html";
import { PORTAL_MESSAGES } from "@/lib/i18n/portal-messages";
import { notifyStaffByPhone } from "@/lib/messaging/notify-staff";
import { reportProblem } from "@/lib/problems/report";
import type { ReportCategory, ReporterType } from "@/lib/reports/rules";

/** Emails and WhatsApps whoever handles the report: super admins, and technicians for Starlink clients. */
export async function notifyStaffOfReport(report: {
  id: string;
  type: ReporterType;
  name: string;
  /** Student ID or Client ID. */
  code: string;
  category: ReportCategory;
  subjectName: string;
  message: string;
}): Promise<void> {
  const fromClient = report.type === "client";
  const lists = await Promise.all([getSuperAdminEmails(), fromClient ? getTechnicianEmails() : []]);
  // Deduplicated in case the same address somehow holds both roles.
  const emails = Array.from(new Set(lists.flat()));

  const name = escapeHtml(report.name);
  const code = escapeHtml(report.code);
  const subject = escapeHtml(report.subjectName || "—");
  const vars = {
    category: escapeHtml(PORTAL_MESSAGES.fr.reports.categories[report.category]),
    message: escapeHtml(report.message).replace(/\n/g, "<br>"),
    ...(fromClient
      ? { clientName: name, clientId: code, siteName: subject }
      : { studentName: name, studentId: code, courseTitle: subject }),
  };

  for (const email of emails) {
    try {
      await sendTemplatedEmail({
        key: fromClient ? "starlink_help_notify_technician" : "student_report_notify",
        to: email,
        locale: "fr",
        vars,
      });
    } catch (err) {
      console.error(`Failed to email ${email} about report ${report.id}:`, err);
      await reportProblem({
        key: `report.email:${report.code}`,
        severity: "daily",
        title: "An email about a reported issue couldn't be sent",
        details: `${report.code} reported an issue, but at least one staff member wasn't emailed.`,
        link: "/admin/reports",
      });
    }
  }

  const dedupeKey = `report:${report.id}`;
  if (fromClient) {
    await notifyStaffByPhone(
      { roles: ["technician", "super_admin"] },
      {
        template: "starlink_help_text",
        dedupeKey,
        vars: { clientName: report.name, clientId: report.code, siteName: report.subjectName || "—" },
      }
    );
  } else {
    // WhatsApp alerts never name a student.
    await notifyStaffByPhone({ roles: ["super_admin"] }, { template: "student_report_text", dedupeKey, vars: {} });
  }
}
