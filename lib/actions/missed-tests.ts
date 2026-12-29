"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity/log";
import { getCourseForEnrollment } from "@/lib/academy/enrollment-course";
import { findQuizById, isQuizClosed, isZeroGiven } from "@/lib/academy/quiz";
import { canOpenStudent } from "@/lib/academy/teacher-access";
import { requireRole } from "@/lib/auth/rbac";
import {
  createQuizSubmission,
  deleteGivenZero,
  getAcademyEnrollmentById,
  getQuizSubmissionsForEnrollment,
  reopenTest,
} from "@/lib/db/academy";
import { getStartedQuizIds } from "@/lib/db/quiz-attempts";
import { formatDateTime, fromDatetimeLocalValue } from "@/lib/utils/date-format";

export type MissedTestState = { message: string } | null;

const field = (formData: FormData, name: string) => String(formData.get(name) ?? "").trim();

/** A closed test this student never took, or was given 0% for. */
async function findMissedTest(formData: FormData) {
  const session = await requireRole(["super_admin", "teacher"]);
  const enrollment = await getAcademyEnrollmentById(field(formData, "enrollmentId"));
  if (!enrollment || !canOpenStudent(session, enrollment)) return { problem: "You can't open this student." };
  const course = await getCourseForEnrollment(enrollment);
  const quiz = findQuizById(course, field(formData, "quizId"));
  if (!course || !quiz || !isQuizClosed(quiz, new Date())) return { problem: "This test isn't closed. Refresh the page." };

  const taken = (await getQuizSubmissionsForEnrollment(enrollment.id, course)).find((s) => s.quizId === quiz.id);
  const zero = !!taken && isZeroGiven(taken) && taken.attemptsUsed === 1;
  const started = !taken && (await getStartedQuizIds(enrollment.id)).has(quiz.id);
  if ((taken && !zero) || started) return { problem: "This student already took the test. Refresh the page." };
  return { session, enrollment, quiz, zero };
}

/** Lets one student take a test they missed, until a new closing date. */
export async function reopenTestAction(_: MissedTestState, formData: FormData): Promise<MissedTestState> {
  const found = await findMissedTest(formData);
  if ("problem" in found) return { message: found.problem! };
  const { session, enrollment, quiz, zero } = found;

  const raw = field(formData, "closesAt");
  if (Number.isNaN(new Date(raw).getTime())) return { message: "Choose the new closing date." };
  const closesAt = fromDatetimeLocalValue(raw)!;
  if (new Date(closesAt) <= new Date()) return { message: "Choose a date in the future (Kinshasa time)." };

  await reopenTest(enrollment.id, quiz.id, closesAt);
  if (zero) await deleteGivenZero(enrollment.id, quiz.id);
  await logActivity(session, "student.test_reopened", {
    target: enrollment.studentId,
    targetId: enrollment.id,
    details: `${quiz.title}, until ${formatDateTime(closesAt)}`,
  });
  revalidatePath("/admin/academy", "layout");
  return null;
}

/** Counts a missed test as 0%. Reopening it takes the 0% back. */
export async function giveZeroAction(_: MissedTestState, formData: FormData): Promise<MissedTestState> {
  const found = await findMissedTest(formData);
  if ("problem" in found) return { message: found.problem! };
  const { session, enrollment, quiz, zero } = found;
  if (zero) return null;

  const now = new Date().toISOString();
  await createQuizSubmission(
    {
      id: crypto.randomUUID(),
      enrollmentId: enrollment.id,
      quizId: quiz.id,
      scorePercent: 0,
      gradingStatus: "graded",
      submittedAt: now,
      finalizedAt: now,
      attempt: 1,
    },
    []
  );
  await logActivity(session, "student.test_zero", {
    target: enrollment.studentId,
    targetId: enrollment.id,
    details: quiz.title,
  });
  revalidatePath("/admin/academy", "layout");
  return null;
}
