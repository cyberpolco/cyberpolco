"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity/log";
import { fromDatetimeLocalValue } from "@/lib/utils/date-format";
import { teacherAfterIntake, type Intake } from "@/lib/academy/intakes";
import { requireRole } from "@/lib/auth/rbac";
import { possibleTeachers } from "@/lib/certificates/teacher";
import { getAcademyCourseById, getAcademyEnrollmentById, setEnrollmentChoice } from "@/lib/db/academy";
import { deleteIntake, getIntakeById, saveIntake, setIntakeLearnersTeacher } from "@/lib/db/intakes";
import { getUsers } from "@/lib/db/users";
import { isIsoDate } from "@/lib/starlink/billing";

export type IntakeFormState = { ok: boolean; message: string } | null;

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

export async function saveIntakeAction(_: IntakeFormState, formData: FormData): Promise<IntakeFormState> {
  const session = await requireRole(["super_admin"]);
  const fail = (message: string) => ({ ok: false, message });

  const id = field(formData, "id");
  const existing = id ? await getIntakeById(id) : undefined;
  if (id && !existing) return fail("This intake no longer exists.");
  // An intake never moves to another course: its learners are on this one.
  const course = await getAcademyCourseById(existing?.courseId ?? field(formData, "courseId"));
  if (!course) return fail("This course no longer exists.");

  const nameFr = field(formData, "nameFr");
  const nameEn = field(formData, "nameEn");
  if (!nameFr || !nameEn) return fail("Give the intake a name in French and in English.");

  const startDate = field(formData, "startDate");
  const endDate = field(formData, "endDate");
  const registrationDeadline = field(formData, "registrationDeadline");
  if (![startDate, endDate, registrationDeadline].every(isIsoDate)) return fail("Fill in the three dates.");
  if (endDate < startDate) return fail("The end date is before the start date.");
  if (registrationDeadline > endDate) return fail("The registration deadline is after the end date.");

  const places = field(formData, "maxPlaces");
  const maxPlaces = places ? Number(places) : null;
  if (maxPlaces !== null && (!Number.isInteger(maxPlaces) || maxPlaces < 1 || maxPlaces > 10_000)) {
    return fail("Places must be a whole number, or empty for no limit.");
  }

  const teacherId = field(formData, "teacherId") || null;
  // The current teacher may stay even if they could no longer be picked.
  if (
    teacherId &&
    teacherId !== existing?.teacherId &&
    !possibleTeachers(await getUsers()).some((u) => u.id === teacherId)
  ) {
    return fail("Choose a teacher from the list.");
  }

  // Ids come from the course, never the form.
  const openingDates: Record<string, string> = {};
  const closingDates: Record<string, string> = {};
  const items = [
    ...course.modules.flatMap((m) => [...m.lessons, ...(m.test ? [m.test] : [])]),
    ...(course.finalExam ? [course.finalExam] : []),
  ];
  for (const item of items) {
    for (const [name, dates] of [["opens", openingDates], ["closes", closingDates]] as const) {
      // Only tests close.
      if (name === "closes" && !("questions" in item)) continue;
      const raw = field(formData, `${name}_${item.id}`);
      if (!raw) continue;
      if (Number.isNaN(new Date(raw).getTime())) return fail(`Check the dates of "${item.title}".`);
      dates[item.id] = fromDatetimeLocalValue(raw)!;
    }
    const [opens, closes] = [openingDates[item.id], closingDates[item.id]];
    if (opens && closes && closes <= opens) return fail(`"${item.title}" closes before it opens.`);
  }

  const intake: Intake = {
    id: existing?.id ?? crypto.randomUUID(),
    courseId: course.id,
    nameFr,
    nameEn,
    startDate,
    endDate,
    registrationDeadline,
    maxPlaces,
    teacherId,
    openingDates,
    closingDates,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
    createdBy: existing ? existing.createdBy : session.userId,
  };
  await saveIntake(intake);
  if (existing && teacherId && teacherId !== existing.teacherId) {
    await setIntakeLearnersTeacher(intake.id, existing.teacherId, teacherId);
  }
  await logActivity(session, "intake.saved", { target: nameEn, targetId: intake.id, details: course.en.title });
  revalidatePath("/admin/academy", "layout");
  // No redirect: the course form on the same page may hold unsaved changes.
  return { ok: true, message: "Intake saved." };
}

export async function deleteIntakeAction(formData: FormData) {
  const session = await requireRole(["super_admin"]);
  const id = field(formData, "id");
  const intake = await getIntakeById(id);
  const deleted = intake && (await deleteIntake(id));
  revalidatePath("/admin/academy", "layout");
  // The page offers this only for an empty intake: a student joined meanwhile.
  if (!deleted) throw new Error("This intake has students.");
  await logActivity(session, "intake.deleted", { target: intake.nameEn, targetId: id });
}

/** Puts a student in an intake, moves them to another, or takes them out. */
export async function setStudentIntakeAction(_: IntakeFormState, formData: FormData): Promise<IntakeFormState> {
  const session = await requireRole(["super_admin"]);
  const enrollment = await getAcademyEnrollmentById(field(formData, "enrollmentId"));
  if (!enrollment) return { ok: false, message: "This student is no longer enrolled." };
  if (enrollment.learningMode === "self_paced" && enrollment.feePaid) {
    return { ok: false, message: "Self-paced students don't join an intake." };
  }

  const intakeId = field(formData, "intakeId");
  const [previous, next] = await Promise.all([
    enrollment.intakeId ? getIntakeById(enrollment.intakeId) : undefined,
    intakeId ? getIntakeById(intakeId) : undefined,
  ]);
  if (intakeId && next?.courseId !== enrollment.courseId) {
    return { ok: false, message: "Choose one of this course's intakes." };
  }

  await setEnrollmentChoice(enrollment.id, {
    intakeId: next?.id ?? null,
    teacherId: teacherAfterIntake(enrollment.teacherId, previous, next ?? null),
  });
  await logActivity(session, "student.intake_set", {
    target: enrollment.studentId,
    targetId: enrollment.id,
    details: next?.nameEn ?? "No intake",
  });
  revalidatePath("/admin/academy", "layout");
  return { ok: true, message: "Saved." };
}
