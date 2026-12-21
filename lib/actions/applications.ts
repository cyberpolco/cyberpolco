"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity/log";
import { requireRole } from "@/lib/auth/rbac";
import { deleteStoredFile } from "@/lib/files/private-store";
import {
  getApplicationById,
  updateApplicationStage,
  updateApplicationStageWithDetails,
  updateApplicationNotes,
  deleteApplication,
  STAGES,
  type Stage,
} from "@/lib/db/applications";
import { isEmailStage, isReopenTransition, isValidStageTransition, type EmailStage } from "@/lib/types/applications";
import { parseStageDetails, stageEmailVars, STAGE_TEMPLATE, HR_FROM, HR_ADDRESS } from "@/lib/applications/stage-email";
import { renderTemplate } from "@/lib/email/templates";
import { sendEmail } from "@/lib/email";

export async function moveApplicationStageAction(id: string, stage: Stage) {
  const session = await requireRole(["super_admin", "hr_recruiter"]);

  if (!STAGES.some((s) => s.value === stage)) {
    throw new Error("Invalid stage");
  }

  const application = await getApplicationById(id);
  if (!application) {
    throw new Error("Application not found");
  }
  if (application.stage === stage) {
    return; // no-op — already on this stage
  }
  if (isReopenTransition(application.stage, stage) && session.role !== "super_admin") {
    throw new Error("Only a super admin can move a candidate back to New.");
  }
  if (!isValidStageTransition(application.stage, stage, { canReopen: session.role === "super_admin" })) {
    throw new Error(
      `Cannot move from "${application.stage}" to "${stage}" — stages can only advance one step at a time (moving to "rejected" is always allowed).`
    );
  }

  await updateApplicationStage(id, stage);
  revalidatePath("/admin/applications");
  revalidatePath(`/admin/applications/${id}`);
}

export async function updateApplicationNotesAction(id: string, notes: string) {
  await requireRole(["super_admin", "hr_recruiter"]);

  await updateApplicationNotes(id, notes);
  revalidatePath(`/admin/applications/${id}`);
}

export async function deleteApplicationAction(formData: FormData) {
  const session = await requireRole(["super_admin"]);

  const id = String(formData.get("id") || "");
  const application = await getApplicationById(id);
  // The CV first: if that fails, the application is still there to retry.
  if (application) await deleteStoredFile(application.cvUrl);
  await deleteApplication(id);
  await logActivity(session, "job_application.deleted", { targetId: id });
  revalidatePath("/admin/applications");
}

type StageResult = { ok: true } | { ok: false; message: string };

/**
 * The email a candidate would get for this stage, with the details HR
 * entered filled in — shown in the move dialog for HR to edit before sending.
 */
export async function previewStageEmailAction(
  id: string,
  stage: EmailStage,
  locale: "fr" | "en",
  rawDetails: unknown
): Promise<{ ok: true; subject: string; html: string } | { ok: false; message: string }> {
  await requireRole(["super_admin", "hr_recruiter"]);
  if (!isEmailStage(stage)) return { ok: false, message: "This stage doesn't send an email." };
  const application = await getApplicationById(id);
  if (!application) return { ok: false, message: "Application not found." };

  const parsed = parseStageDetails(stage, rawDetails, true);
  if (!parsed.ok) return parsed;
  const lang = locale === "en" ? "en" : "fr";
  const { subject, html } = await renderTemplate(
    STAGE_TEMPLATE[stage],
    lang,
    stageEmailVars(stage, parsed.details, lang, application)
  );
  return { ok: true, subject, html };
}

/**
 * Moves a candidate into Interview, Offer, Hired or Rejected, saving the
 * details HR set and — unless `email` is null — sending the candidate the
 * (possibly edited) email from hr@. The email goes first: if the provider
 * refuses it, the candidate stays where they were so HR can retry.
 */
export async function moveApplicationToEmailStageAction(
  id: string,
  stage: EmailStage,
  rawDetails: unknown,
  email: { subject: string; html: string } | null
): Promise<StageResult> {
  const session = await requireRole(["super_admin", "hr_recruiter"]);
  if (!isEmailStage(stage)) return { ok: false, message: "This stage doesn't send an email." };

  const application = await getApplicationById(id);
  if (!application) return { ok: false, message: "Application not found." };
  if (application.stage !== stage && !isValidStageTransition(application.stage, stage)) {
    return { ok: false, message: `Can't move from "${application.stage}" to "${stage}".` };
  }

  const parsed = parseStageDetails(stage, rawDetails, email !== null);
  if (!parsed.ok) return parsed;

  const now = new Date().toISOString();
  const record: Record<string, unknown> = { ...parsed.details, savedAt: now };

  if (email) {
    const subject = String(email.subject || "").trim().slice(0, 300);
    const html = String(email.html || "").slice(0, 100_000);
    if (!subject || !html.trim()) return { ok: false, message: "The email needs a subject and a message." };
    try {
      await sendEmail({ to: application.email, from: HR_FROM, replyTo: HR_ADDRESS, subject, html });
    } catch (err) {
      console.error(`Stage email (${stage}) to candidate failed:`, err);
      return { ok: false, message: "The email couldn't be sent, so the candidate wasn't moved. Try again." };
    }
    Object.assign(record, { emailedAt: now, emailSubject: subject, emailedBy: session.email });
  }

  await updateApplicationStageWithDetails(id, stage, {
    ...(application.stageDetails ?? {}),
    [stage]: record,
  });
  revalidatePath("/admin/applications");
  revalidatePath(`/admin/applications/${id}`);
  return { ok: true };
}
