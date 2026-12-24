"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity/log";
import { canOpenStudent } from "@/lib/academy/teacher-access";
import { requireRole } from "@/lib/auth/rbac";
import { issueCertificate, parseLanguage } from "@/lib/certificates/service";
import type { CertificateSettings } from "@/lib/certificates/settings";
import { possibleTeachers } from "@/lib/certificates/teacher";
import { getAcademyEnrollmentById, setEnrollmentCertificate, setEnrollmentTeacher } from "@/lib/db/academy";
import { getCertificateById, revokeCertificate } from "@/lib/db/certificates";
import { getSettings, saveSettings } from "@/lib/db/settings";
import { getUsers } from "@/lib/db/users";

export type CertificateFormState = { ok: boolean; message: string } | null;

function field(formData: FormData, name: string): string {
  return String(formData.get(name) || "").trim();
}

function refresh(enrollmentId: string) {
  revalidatePath(`/admin/academy/students/${enrollmentId}`);
  revalidatePath("/admin/academy/students");
  revalidatePath("/admin/academy/certificates");
  revalidatePath(`/admin/academy/my-courses/${enrollmentId}`);
}

export async function setStudentTeacherAction(_: CertificateFormState, formData: FormData): Promise<CertificateFormState> {
  const session = await requireRole(["super_admin"]);
  const enrollment = await getAcademyEnrollmentById(field(formData, "enrollmentId"));
  const teacher = possibleTeachers(await getUsers()).find((u) => u.id === field(formData, "teacherId"));
  if (!enrollment || !teacher) return { ok: false, message: "Choose a teacher from the list." };
  await setEnrollmentTeacher(enrollment, teacher.id);
  await logActivity(session, "student.teacher_set", {
    target: enrollment.studentId,
    targetId: enrollment.id,
    details: teacher.name!,
  });
  refresh(enrollment.id);
  return { ok: true, message: "Teacher saved." };
}

export async function issueCertificateAction(_: CertificateFormState, formData: FormData): Promise<CertificateFormState> {
  const session = await requireRole(["super_admin", "teacher"]);
  const language = parseLanguage(field(formData, "language"));
  if (!language) return { ok: false, message: "Choose a language." };
  const enrollment = await getAcademyEnrollmentById(field(formData, "enrollmentId"));
  if (!enrollment || !canOpenStudent(session, enrollment)) {
    return { ok: false, message: "This student isn't assigned to you." };
  }

  const result = await issueCertificate({
    enrollmentId: field(formData, "enrollmentId"),
    studentName: field(formData, "studentName"),
    language,
    issuedBy: session.userId,
  });
  if (!result.ok) return result;

  const { certificate } = result;
  await logActivity(session, "certificate.issued", {
    target: certificate.studentId,
    targetId: certificate.enrollmentId,
    details: certificate.number,
  });
  refresh(certificate.enrollmentId);
  return { ok: true, message: `Certificate ${certificate.number} issued.` };
}

// Correcting one = revoking it, then issuing it again under a new number.
export async function revokeCertificateAction(_: CertificateFormState, formData: FormData): Promise<CertificateFormState> {
  const session = await requireRole(["super_admin"]);
  const reason = field(formData, "reason").slice(0, 300);
  if (!reason) return { ok: false, message: "Enter a reason." };
  const certificate = await getCertificateById(field(formData, "certificateId"));
  if (!certificate) return { ok: false, message: "Certificate not found." };

  if (!(await revokeCertificate(certificate.id, session.userId, reason))) {
    return { ok: false, message: "This certificate was already cancelled." };
  }
  await setEnrollmentCertificate(certificate.enrollmentId, null);
  // The reason is typed text, so it stays on the certificate, not in the log.
  await logActivity(session, "certificate.revoked", {
    target: certificate.studentId,
    targetId: certificate.enrollmentId,
    details: certificate.number,
  });
  refresh(certificate.enrollmentId);
  return { ok: true, message: `Certificate ${certificate.number} cancelled.` };
}

export async function saveCertificateSettingsAction(
  _: CertificateFormState,
  formData: FormData
): Promise<CertificateFormState> {
  const session = await requireRole(["super_admin"]);
  const value = (name: keyof CertificateSettings) => field(formData, name).slice(0, 160);
  const certificateSettings: CertificateSettings = {
    companyName: value("companyName"),
    address: value("address"),
    rccm: value("rccm"),
    email: value("email"),
    signatoryName: value("signatoryName"),
    signatoryTitleFr: value("signatoryTitleFr"),
    signatoryTitleEn: value("signatoryTitleEn"),
  };
  if (Object.values(certificateSettings).some((v) => !v)) return { ok: false, message: "Fill in every field." };

  await saveSettings({ ...(await getSettings()), certificateSettings });
  await logActivity(session, "certificate.settings_changed");
  revalidatePath("/admin/academy/certificates");
  return { ok: true, message: "Saved. New certificates will use these details." };
}
