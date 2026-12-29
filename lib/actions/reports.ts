"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity/log";
import { requireRole } from "@/lib/auth/rbac";
import { countOpenReportsBy, createReport, deleteReport, updateReport } from "@/lib/db/reports";
import { notifyStaffOfReport } from "@/lib/notifications/notify-report";
import { checkRateLimit } from "@/lib/rate-limit";
import { getOwnReporter } from "@/lib/reports/reporter";
import {
  checkReport,
  MAX_ANSWER,
  MAX_OPEN,
  MAX_PER_HOUR,
  REPORT_STATUSES,
  reporterTypesFor,
  type ReportCategory,
  type ReportError,
} from "@/lib/reports/rules";

const field = (formData: FormData, name: string) => String(formData.get(name) ?? "").trim();

/** A student or client reports a problem. Who they are comes from the session, never from the form. */
export async function sendReportAction(formData: FormData): Promise<{ error: ReportError | null }> {
  const session = await requireRole(["viewer"]);
  const reporter = await getOwnReporter(session);
  if (!reporter) return { error: "failed" };

  const input = {
    category: field(formData, "category"),
    subjectId: field(formData, "subjectId"),
    // Browsers send line breaks as two characters: count them as the form does.
    message: field(formData, "message").replace(/\r\n/g, "\n"),
  };
  const error = checkReport(reporter.type, input, reporter.subjects);
  if (error) return { error };
  if ((await countOpenReportsBy(reporter.type, reporter.id)) >= MAX_OPEN) return { error: "tooMany" };
  const { success } = await checkRateLimit(`report:${session.userId}`, MAX_PER_HOUR, 60 * 60_000);
  if (!success) return { error: "tooFast" };

  const report = {
    id: crypto.randomUUID(),
    category: input.category as ReportCategory,
    subjectId: input.subjectId || null,
    subjectName: reporter.subjects.find((s) => s.id === input.subjectId)?.name ?? "",
    message: input.message,
  };
  await createReport({ ...report, reporterType: reporter.type, reporterId: reporter.id });

  // The report is saved: a failed alert must not tell them it wasn't.
  try {
    await notifyStaffOfReport({ ...report, type: reporter.type, name: reporter.name, code: reporter.code });
  } catch (err) {
    console.error("Failed to alert staff about a report:", err);
  }

  revalidatePath("/admin", "layout");
  return { error: null };
}

/** Saves the answer and the private note, and the status when one of its buttons was used. */
export async function updateReportAction(formData: FormData) {
  const session = await requireRole(["super_admin", "technician"]);

  const status = REPORT_STATUSES.find((s) => s === formData.get("status"));
  const report = await updateReport(field(formData, "id"), reporterTypesFor(session.role), {
    answer: field(formData, "answer").slice(0, MAX_ANSWER),
    staffNote: field(formData, "staffNote").slice(0, MAX_ANSWER),
    status,
    by: session.userId,
  });
  if (report && status) {
    await logActivity(session, "report.status_changed", { targetId: report.id, details: status });
  }
  revalidatePath("/admin", "layout");
}

export async function deleteReportAction(formData: FormData) {
  const session = await requireRole(["super_admin"]);

  const id = field(formData, "id");
  await deleteReport(id);
  await logActivity(session, "report.deleted", { targetId: id });
  revalidatePath("/admin", "layout");
}
