"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logActivity } from "@/lib/activity/log";
import { requireRole } from "@/lib/auth/rbac";
import { getAcademyApplicationById, setAcademyApplicationStatus } from "@/lib/db/academy-applications";
import { getSettings, saveSettings } from "@/lib/db/settings";
import { parseUsdToCents } from "@/lib/content/money";
import { approveAcademyApplicationManually, resendAcademyCredentials } from "@/lib/academy/registration";
import { migrateStudentLoginIds } from "@/lib/academy/login-migration";

const PAGE = "/admin/academy/applications";

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

// For applicants who paid some other way (cash, a payment PawaPay never
// confirmed) — runs the exact same activation a completed payment does.
export async function approveAcademyApplicationAction(formData: FormData) {
  const session = await requireRole(["super_admin"]);
  const approved = await approveAcademyApplicationManually(field(formData, "id"), session, field(formData, "note") || null);
  if (approved) await logActivity(session, "application.approved", { targetId: field(formData, "id") });
  revalidatePath(PAGE);
  redirect(`${PAGE}?${approved ? "approved=1" : "error=not-approvable"}`);
}

export async function rejectAcademyApplicationAction(formData: FormData) {
  const session = await requireRole(["super_admin"]);
  const application = await getAcademyApplicationById(field(formData, "id"));
  // A completed application already has an account — rejecting it here
  // would leave the record and the login out of sync.
  if (!application || application.status === "completed") redirect(`${PAGE}?error=not-rejectable`);

  await setAcademyApplicationStatus(application.id, "rejected", {
    reviewedBy: session.userId,
    reviewedAt: new Date().toISOString(),
    reviewNote: field(formData, "note") || null,
  });
  await logActivity(session, "application.rejected", { targetId: application.id });
  revalidatePath(PAGE);
  redirect(PAGE);
}

export async function resendAcademyCredentialsAction(formData: FormData) {
  const session = await requireRole(["super_admin"]);
  const application = await getAcademyApplicationById(field(formData, "id"));
  const sent = application ? await resendAcademyCredentials(application) : false;
  if (sent) {
    await logActivity(session, "password.reset_by_staff", {
      target: application?.studentId,
      targetId: application?.userId,
      details: "Login details sent again",
    });
  }
  redirect(`${PAGE}?${sent ? "resent=1" : "error=not-resendable"}`);
}

export async function updateAcademyRegistrationFeeAction(formData: FormData) {
  await requireRole(["super_admin"]);
  const cents = parseUsdToCents(field(formData, "fee"));
  if (cents === null || cents <= 0) redirect(`${PAGE}?error=fee`);

  const current = await getSettings();
  await saveSettings({ ...current, academyRegistrationFeeCents: cents });
  revalidatePath(PAGE);
  revalidatePath("/[locale]/academy/register", "page");
  revalidatePath("/[locale]/services/[slug]", "page"); // course catalog
  redirect(`${PAGE}?fee=1`);
}

// One-off (but safe to repeat: only students still without a cpcac ID are
// touched) — gives every existing student their login ID and emails it.
export async function migrateStudentLoginIdsAction() {
  await requireRole(["super_admin"]);
  const { migrated, notEmailed } = await migrateStudentLoginIds();
  revalidatePath(PAGE);
  revalidatePath("/admin/users");
  const failed = notEmailed.length ? `&notEmailed=${encodeURIComponent(notEmailed.join(","))}` : "";
  redirect(`${PAGE}?migrated=${migrated}${failed}`);
}
