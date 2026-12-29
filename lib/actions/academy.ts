"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logActivity } from "@/lib/activity/log";
import { requireRole } from "@/lib/auth/rbac";
import { canGrade, canOpenCourse, canOpenStudent } from "@/lib/academy/teacher-access";
import { needsApproval } from "@/lib/auth/approval";
import { possibleTeachers, sharedTeacherId } from "@/lib/certificates/teacher";
import { getUsers } from "@/lib/db/users";
import { addPendingChange } from "@/lib/db/pending-changes";
import {
  saveAcademyCourse,
  getAcademyCourseById,
  deleteAcademyCourse,
  saveAcademyEnrollment,
  deleteAcademyEnrollment,
  getAcademyEnrollmentById,
  getEnrollmentByStudentId,
  getEnrollmentsByStudentId,
  getNextStudentId,
  getQuizSubmissionsForEnrollment,
  getQuizAnswerById,
  getQuizSubmissionById,
  createQuizSubmission,
  updateQuizAnswerReview,
  recomputeSubmissionScore,
  setEnrollmentCompletedLessons,
  setEnrollmentChoice,
  markEnrollmentFeePaid,
  type AcademyCourse,
  type AcademyEnrollment,
  type Module,
  type Lesson,
  type Quiz,
  type QuizQuestion,
  type QuizAnswer,
  type LearningMode,
} from "@/lib/db/academy";
import { notifyStaffByPhone } from "@/lib/messaging/notify-staff";
import { isValidCourseIdPrefix } from "@/lib/content/academy-options";
import { parseUsdToCents } from "@/lib/content/money";
import { courseStanding, takeAgain } from "@/lib/academy/standing";
import { courseHasFee, learningModeFeeCents, referralDiscountedCents } from "@/lib/academy/pricing";
import { getAvailableReferralReward, reserveReferralReward } from "@/lib/db/referrals";
import { parseRegistrationAnswers } from "@/lib/academy/registration-questions";
import { deleteReportsBy } from "@/lib/db/reports";
import { deleteLearnerProfile, getLearnerProfile, saveLearnerProfile } from "@/lib/db/learner-profiles";
import { getPortalI18n } from "@/lib/i18n/portal";
import { courseSlug } from "@/lib/academy/course-slug";
import { parseLessonMedia } from "@/lib/academy/lesson-media";
import { folderOf } from "@/lib/files/folders";
import { privatePathname } from "@/lib/files/private-store";
import { lessonAvailability } from "@/lib/academy/availability";
import { getCourseForEnrollment } from "@/lib/academy/enrollment-course";
import { answerIntakeQuestion, choosableIntakes, intakeQuestion, teacherAfterIntake } from "@/lib/academy/intakes";
import { getIntakeById, getIntakes } from "@/lib/db/intakes";
import { todayIso } from "@/lib/starlink/billing";
import {
  isQuizAvailable,
  scoreMultipleChoice,
  scoreMultipleSelect,
  computeSubmissionScore,
  findQuizById,
} from "@/lib/academy/quiz";
import { MAX_TIME_LIMIT_MINUTES, answersToMark, inTime, readAnswers } from "@/lib/academy/timed-test";
import { getQuizAttempt, saveAttemptAnswers, startQuizAttempt } from "@/lib/db/quiz-attempts";
import { PHONE_REGEX } from "@/lib/validation/phone";
import { initiateDeposit, predictProvider, checkDepositStatus } from "@/lib/pawapay/client";
import {
  createPendingPawaPayTransaction,
  getPawaPayTransactionByPawaPayId,
  getPawaPayTransactionsForReference,
  markPawaPayTransactionStatus,
  IN_PROGRESS_STATUSES,
} from "@/lib/db/payments";
import { applyDepositOutcome } from "@/lib/pawapay/reconcile";
import { reportPawaPayRejection, reportPawaPayUnreachable } from "@/lib/pawapay/alerts";
import { fromDatetimeLocalValue, siteDay } from "@/lib/utils/date-format";

function field(formData: FormData, name: string): string {
  return String(formData.get(name) || "");
}

// Blank = that learning mode isn't offered (null); anything else must be a
// valid USD amount.
function parseFeeField(formData: FormData, name: string, label: string): number | null {
  const raw = field(formData, name).trim();
  if (!raw) return null;
  const cents = parseUsdToCents(raw);
  if (cents === null) throw new Error(`Invalid ${label} "${raw}" — expected a USD amount like 49.99.`);
  return cents > 0 ? cents : null;
}

/** Blank = null. */
function parseWholeNumber(formData: FormData, name: string, label: string, min: number, max: number): number | null {
  const raw = field(formData, name).trim();
  if (!raw) return null;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`Invalid ${label} "${raw}" — expected a whole number from ${min} to ${max}.`);
  }
  return value;
}

// Parses a module test or the course's final exam — same field-naming
// convention as the lesson parsing above (`${prefix}_question_${j}_...`).
// Returns null when nothing was configured, so a course/module with no
// quiz stays null instead of an empty-but-present Quiz object.
function parseQuiz(formData: FormData, prefix: string): Quiz | null {
  const title = field(formData, `${prefix}_title`);
  const availableAtRaw = field(formData, `${prefix}_availableAt`);
  const questionCount = Number(formData.get(`${prefix}_questionCount`) || 0);
  const media = parseLessonMedia(formData, prefix, isLessonAudio);
  if (!title && !availableAtRaw && questionCount === 0 && media.length === 0) return null;

  const questions: QuizQuestion[] = [];
  for (let j = 0; j < questionCount; j++) {
    const id = field(formData, `${prefix}_question_${j}_id`) || crypto.randomUUID();
    const text = field(formData, `${prefix}_question_${j}_text`);
    const shared = { id, text, media: parseLessonMedia(formData, `${prefix}_question_${j}`, isLessonAudio) };
    const type = field(formData, `${prefix}_question_${j}_type`) || "multiple_choice";

    if (type === "free_text") {
      questions.push({
        ...shared,
        type: "free_text",
        rubric: field(formData, `${prefix}_question_${j}_rubric`),
        modelAnswer: field(formData, `${prefix}_question_${j}_modelAnswer`),
      });
      continue;
    }

    const optionCount = Number(formData.get(`${prefix}_question_${j}_optionCount`) || 0);
    const options: string[] = [];
    for (let k = 0; k < optionCount; k++) {
      options.push(field(formData, `${prefix}_question_${j}_option_${k}`));
    }

    if (type === "multiple_select") {
      const correctOptionIndexes = formData
        .getAll(`${prefix}_question_${j}_correctOptionIndexes`)
        .map((v) => Number(v));
      questions.push({ ...shared, type: "multiple_select", options, correctOptionIndexes });
    } else {
      questions.push({
        ...shared,
        type: "multiple_choice",
        options,
        correctOptionIndex: Number(formData.get(`${prefix}_question_${j}_correctOption`) || 0),
      });
    }
  }

  return {
    id: field(formData, `${prefix}_id`) || crypto.randomUUID(),
    title,
    availableAt: fromDatetimeLocalValue(availableAtRaw),
    // The final exam's form has no such field.
    maxAttempts: field(formData, `${prefix}_maxAttempts`) === "2" ? 2 : 1,
    timeLimitMinutes: parseWholeNumber(formData, `${prefix}_timeLimitMinutes`, "time limit", 1, MAX_TIME_LIMIT_MINUTES),
    media,
    questions,
  };
}

function isLessonAudio(url: string): boolean {
  return folderOf(privatePathname(url) ?? "") === "lesson-audio";
}

function parseModules(formData: FormData): Module[] {
  const moduleCount = Number(formData.get("moduleCount") || 0);
  const modules: Module[] = [];

  for (let i = 0; i < moduleCount; i++) {
    const lessonCount = Number(formData.get(`module_${i}_lessonCount`) || 0);
    const lessons: Lesson[] = [];

    for (let j = 0; j < lessonCount; j++) {
      lessons.push({
        id: field(formData, `module_${i}_lesson_${j}_id`) || crypto.randomUUID(),
        title: field(formData, `module_${i}_lesson_${j}_title`),
        description: field(formData, `module_${i}_lesson_${j}_description`),
        materialUrl: field(formData, `module_${i}_lesson_${j}_materialUrl`) || null,
        materialFileName: field(formData, `module_${i}_lesson_${j}_materialFileName`) || null,
        media: parseLessonMedia(formData, `module_${i}_lesson_${j}`, isLessonAudio),
        availableAt: fromDatetimeLocalValue(field(formData, `module_${i}_lesson_${j}_availableAt`)),
      });
    }

    modules.push({
      id: field(formData, `module_${i}_id`) || crypto.randomUUID(),
      title: field(formData, `module_${i}_title`),
      lessons,
      test: parseQuiz(formData, `module_${i}_test`),
    });
  }

  return modules;
}

export async function upsertAcademyCourseAction(formData: FormData) {
  const session = await requireRole(["super_admin", "teacher"]);

  const existingId = field(formData, "id");
  const titleFr = field(formData, "title_fr");
  const titleEn = field(formData, "title_en");
  // Left blank: made from the title again. saveAcademyCourse numbers duplicates.
  const slug = courseSlug(field(formData, "slug")) || courseSlug(titleEn || titleFr);
  // Source createdAt/createdBy from the DB record, not the submitted form —
  // see the identical comment in lib/actions/starlink.ts.
  const existing = existingId ? await getAcademyCourseById(existingId) : undefined;
  // Only super admins create courses; teachers edit the ones they were given.
  if (session.role !== "super_admin" && !(existing && (await canOpenCourse(session, existing.id)))) {
    throw new Error("Not authorized.");
  }

  // The Course ID (4-letter prefix + creation year) is assigned once and
  // never regenerated. Only a super_admin may set the prefix — a teacher
  // submitting one is ignored, not just hidden in the UI.
  let courseId = existing?.courseId ?? null;
  if (!courseId && session.role === "super_admin") {
    const prefix = field(formData, "courseIdPrefix").toUpperCase();
    if (prefix) {
      if (!isValidCourseIdPrefix(prefix)) {
        throw new Error(`Invalid Course ID "${prefix}" — expected exactly 4 letters.`);
      }
      const yy = siteDay().slice(2, 4);
      courseId = `${prefix}${yy}`;
    }
  }

  // Learning-mode prices: super_admin-only, same rule as the Course ID
  // prefix above — a teacher's submitted values are ignored, not just hidden
  // in the UI. A blank field means that mode isn't offered.
  let selfPacedFeeCents = existing?.selfPacedFeeCents ?? null;
  let classroomFeeCents = existing?.classroomFeeCents ?? null;
  // Also super_admin-only: it decides what personal data learners are asked for.
  let collectsLearnerProfile = existing?.collectsLearnerProfile ?? false;
  if (session.role === "super_admin") {
    selfPacedFeeCents = parseFeeField(formData, "selfPacedFeeUsd", "self-paced price");
    classroomFeeCents = parseFeeField(formData, "classroomFeeUsd", "classroom price");
    collectsLearnerProfile = formData.get("collectsLearnerProfile") === "on";
  }

  const course: AcademyCourse = {
    id: existingId || crypto.randomUUID(),
    courseId,
    slug,
    fr: { title: titleFr, description: field(formData, "description_fr") },
    en: { title: titleEn, description: field(formData, "description_en") },
    modules: parseModules(formData),
    selfPacedFeeCents,
    classroomFeeCents,
    collectsLearnerProfile,
    finalExam: parseQuiz(formData, "finalExam"),
    passMark: parseWholeNumber(formData, "passMark", "pass mark", 1, 100),
    durationHours: parseWholeNumber(formData, "durationHours", "course length", 1, 2000),
    createdAt: existing ? existing.createdAt : new Date().toISOString(),
    createdBy: existing ? existing.createdBy : session.userId,
  };

  // Always for a teacher, even on a course they created.
  if (existing && session.role !== "super_admin") {
    await addPendingChange({
      targetTable: "academy_course",
      targetId: existing.id,
      proposedData: course,
      proposedBy: session.userId,
    });
    redirect("/admin/academy/courses?pending=1");
  }

  await saveAcademyCourse(course);
  revalidatePath("/admin/academy/courses");
  revalidatePath("/[locale]/services/[slug]", "page"); // course catalog
  redirect("/admin/academy/courses");
}

export async function deleteAcademyCourseAction(formData: FormData) {
  const session = await requireRole(["super_admin"]);

  const id = field(formData, "id");
  await deleteAcademyCourse(id);
  await logActivity(session, "course.deleted", { targetId: id });
  revalidatePath("/admin/academy/courses");
  revalidatePath("/[locale]/services/[slug]", "page"); // course catalog
}

// Manual enrollment is super-admin only, like marking a fee paid.
export async function createEnrollmentAction(formData: FormData) {
  const session = await requireRole(["super_admin"]);

  // "Existing student" mode reuses an already-registered student's identity
  // (id/name/email/phone) so the same person can be enrolled in more than one
  // course without minting a second Student ID. That identity is looked up
  // from the DB, not trusted from the form, same reasoning as
  // createdAt/createdBy above.
  const existingStudentId = field(formData, "existingStudentId");
  let identity: Pick<AcademyEnrollment, "studentId" | "studentName" | "email" | "phone">;

  if (existingStudentId) {
    const existing = await getEnrollmentByStudentId(existingStudentId);
    if (!existing) throw new Error(`Unknown Student ID "${existingStudentId}".`);
    identity = existing;
  } else {
    const firstName = field(formData, "firstName");
    const lastName = field(formData, "lastName");
    identity = {
      studentId: await getNextStudentId(firstName, lastName),
      studentName: `${firstName} ${lastName}`.trim(),
      email: field(formData, "email"),
      phone: field(formData, "phone"),
    };
  }

  const courseId = field(formData, "courseId");
  const course = await getAcademyCourseById(courseId);
  if (!course) throw new Error("Unknown course.");

  const otherEnrollments = existingStudentId ? await getEnrollmentsByStudentId(existingStudentId) : [];
  const already = otherEnrollments.find((e) => e.courseId === courseId);
  if (already) redirect(`/admin/academy/students/${already.id}`);

  const chosenTeacherId = field(formData, "teacherId");
  if (chosenTeacherId && !possibleTeachers(await getUsers()).some((u) => u.id === chosenTeacherId)) {
    throw new Error("Choose a teacher from the list.");
  }

  // Optional "already paid" (cash, bank transfer, …): the mode they paid
  // for — only a mode this course actually prices.
  const paidMode = field(formData, "paidMode") as LearningMode | "";
  const markPaid =
    (paidMode === "self_paced" || paidMode === "classroom") &&
    learningModeFeeCents(course, paidMode) !== null;
  const now = new Date().toISOString();

  // Staff may pick any intake, even a full or closed one.
  const intakeId = field(formData, "intakeId");
  const intake = intakeId && !(markPaid && paidMode === "self_paced") ? await getIntakeById(intakeId) : undefined;
  if (intake && intake.courseId !== courseId) throw new Error("Choose one of this course's intakes.");

  const enrollment: AcademyEnrollment = {
    id: crypto.randomUUID(),
    ...identity,
    courseId,
    completedLessonIds: [],
    certificateIssued: false,
    certificateFileUrl: null,
    feePaid: markPaid,
    feePaidAt: markPaid ? now : null,
    feePaidBy: markPaid ? session.userId : null,
    learningMode: markPaid ? (paidMode as LearningMode) : null,
    lessonAvailability: {},
    teacherId: chosenTeacherId || intake?.teacherId || sharedTeacherId(otherEnrollments),
    intakeId: intake?.id ?? null,
    createdAt: now,
    createdBy: session.userId,
  };

  await saveAcademyEnrollment(enrollment);
  if (markPaid) {
    await logActivity(session, "payment.fee_marked_paid", {
      target: enrollment.studentId,
      targetId: enrollment.id,
      details: `${course.en.title} (while enrolling)`,
    });
  }
  revalidatePath("/admin/academy/students");
  redirect(existingStudentId ? `/admin/academy/students/${enrollment.id}` : "/admin/academy/students");
}

// Unlocks a paid course for a learner who paid outside PawaPay (cash, bank
// transfer, …). Records the learning mode they paid for, which drives lesson
// availability. Super-admin only: it's a financial decision.
export async function markEnrollmentPaidAction(formData: FormData) {
  const session = await requireRole(["super_admin"]);

  const enrollment = await getAcademyEnrollmentById(field(formData, "enrollmentId"));
  if (!enrollment) throw new Error("Unknown enrollment.");
  const course = await getAcademyCourseById(enrollment.courseId);
  const mode = field(formData, "learningMode") as LearningMode;
  if (!course || (mode !== "self_paced" && mode !== "classroom") || learningModeFeeCents(course, mode) === null) {
    throw new Error("Choose one of this course's pricing options.");
  }

  if (!enrollment.feePaid) {
    await markEnrollmentFeePaid(enrollment.id, { learningMode: mode, paidBy: session.userId });
    await logActivity(session, "payment.fee_marked_paid", {
      target: enrollment.studentId,
      targetId: enrollment.id,
      details: course.en.title,
    });
  }
  revalidatePath(`/admin/academy/students/${enrollment.id}`);
  revalidatePath("/admin/academy/students");
}

export async function deleteEnrollmentAction(formData: FormData) {
  const session = await requireRole(["super_admin"]);

  const id = field(formData, "id");
  const enrollment = await getAcademyEnrollmentById(id);
  await deleteAcademyEnrollment(id);
  await logActivity(session, "student.deleted", { target: enrollment?.studentId, targetId: id });
  // Don't keep personal answers for someone who is no longer a student.
  if (enrollment && (await getEnrollmentsByStudentId(enrollment.studentId)).length === 0) {
    await deleteLearnerProfile(enrollment.studentId);
    await deleteReportsBy("student", enrollment.studentId);
  }
  revalidatePath("/admin/academy/students");
}

// Per-student lesson availability overrides — see lib/academy/availability.ts.
// Each lesson's `lesson_<id>_mode` is "default" (no override), "open"
// (available now), "scheduled" (available from `lesson_<id>_at`) or
// "locked". Lesson ids come from the course, never the form, so a stale or
// forged field can't add keys for lessons that don't exist. A teacher editing
// a student they didn't enroll needs approval, like course edits.
export async function updateLessonAvailabilityAction(formData: FormData) {
  const session = await requireRole(["super_admin", "teacher"]);

  const id = field(formData, "id");
  const enrollment = await getAcademyEnrollmentById(id);
  if (!enrollment || !canOpenStudent(session, enrollment)) redirect("/admin/academy/students");
  const course = await getAcademyCourseById(enrollment.courseId);
  if (!course) redirect(`/admin/academy/students/${id}`);

  const now = new Date().toISOString();
  const lessonAvailability: Record<string, string | null> = {};
  for (const lesson of course.modules.flatMap((m) => m.lessons)) {
    const mode = field(formData, `lesson_${lesson.id}_mode`);
    if (mode === "locked") {
      lessonAvailability[lesson.id] = null;
    } else if (mode === "open") {
      // Keep an existing past date rather than bumping it on every save.
      const previous = enrollment.lessonAvailability[lesson.id];
      lessonAvailability[lesson.id] = previous && previous <= now ? previous : now;
    } else if (mode === "scheduled") {
      const at = fromDatetimeLocalValue(field(formData, `lesson_${lesson.id}_at`));
      if (!at) throw new Error(`Pick a date for "${lesson.title}", or choose a different option.`);
      lessonAvailability[lesson.id] = at;
    }
  }

  const updated: AcademyEnrollment = { ...enrollment, lessonAvailability };

  if (
    needsApproval({ existingRecord: enrollment, sessionUserId: session.userId, sessionRole: session.role })
  ) {
    await addPendingChange({
      targetTable: "academy_enrollment",
      targetId: enrollment.id,
      proposedData: updated,
      proposedBy: session.userId,
    });
    redirect(`/admin/academy/students/${id}?pending=1`);
  }

  await saveAcademyEnrollment(updated);
  revalidatePath(`/admin/academy/students/${id}`);
  revalidatePath("/admin/academy/my-courses");
  redirect(`/admin/academy/students/${id}`);
}

// Resolves the enrollment record behind a viewer session — a student can
// have several enrollment rows (one per course, see getNextStudentId), but
// users.linkedId only points at one of them. Every self-service action below
// uses the returned studentId to verify a submitted enrollmentId/courseId
// actually belongs to the caller before touching it, instead of trusting
// the form.
async function requireOwnEnrollment(session: {
  viewerType?: string | null;
  linkedId?: string | null;
}): Promise<AcademyEnrollment> {
  if (session.viewerType !== "academy_student" || !session.linkedId) redirect("/admin/dashboard");
  const linkedEnrollment = await getAcademyEnrollmentById(session.linkedId);
  if (!linkedEnrollment) redirect("/admin/dashboard");
  return linkedEnrollment;
}

// Self-service payment: the student clicks "Pay", confirms/edits their
// mobile money number, and we push a real PawaPay deposit request to their
// phone. The enrollment is verified via requireOwnEnrollment + a studentId
// match, never trusted from the form alone. Unlike the old honor-system
// version, this does NOT mark the fee paid itself — that only happens once
// the deposit reaches COMPLETED, via lib/pawapay/reconcile.ts (called from
// the callback route or refreshAcademyDepositStatusAction below). See the
// identical comment on initiateStarlinkDepositAction in
// lib/actions/starlink.ts for why this is restricted to Congolese (+243)
// numbers charged in USD.
//
// Returns a result object rather than throwing for expected/validation
// failures — see the identical comment on initiateStarlinkDepositAction for
// why: Next.js replaces a Server Action's thrown error message with a
// generic string in production builds, which would swallow the actual
// reason. Only genuinely unexpected bugs should still throw.
export async function initiateAcademyDepositAction(
  formData: FormData
): Promise<{ ok: true } | { ok: false; message: string }> {
  const session = await requireRole(["viewer"]);
  const { studentId } = await requireOwnEnrollment(session);

  const enrollment = await getAcademyEnrollmentById(field(formData, "enrollmentId"));
  if (!enrollment || enrollment.studentId !== studentId) redirect("/admin/academy/my-courses");

  const course = await getAcademyCourseById(enrollment.courseId);
  if (!course || !courseHasFee(course)) redirect(`/admin/academy/my-courses/${enrollment.id}`);
  if (enrollment.feePaid) redirect(`/admin/academy/my-courses/${enrollment.id}`);

  const { t } = await getPortalI18n();
  const learningMode = field(formData, "learningMode") as LearningMode;
  const feeCents =
    learningMode === "self_paced" || learningMode === "classroom" ? learningModeFeeCents(course, learningMode) : null;
  if (!feeCents) return { ok: false, message: t.payment.errors.chooseOption };

  // A classroom learner joins one of the course's intakes, if it has any.
  const intakes = learningMode === "classroom" ? (await getIntakes()).filter((i) => i.courseId === course.id) : [];
  const intake = choosableIntakes(intakes, course.id, todayIso(), enrollment.intakeId).find(
    (i) => i.id === field(formData, "intakeId")
  );
  if (intakes.length > 0 && !intake) return { ok: false, message: t.payment.errors.intakeUnavailable };

  const phoneNumber = field(formData, "phoneNumber").trim();
  if (!PHONE_REGEX.test(phoneNumber)) {
    return { ok: false, message: t.payment.errors.invalidPhone };
  }

  let prediction;
  try {
    prediction = await predictProvider(phoneNumber);
  } catch (err) {
    console.error("PawaPay predict-provider failed:", err);
    await reportPawaPayUnreachable(err);
    return { ok: false, message: t.payment.errors.verifyFailed };
  }
  if (prediction.country !== "COD") {
    return { ok: false, message: t.payment.errors.codOnly };
  }

  // The chosen mode is recorded on the enrollment (not the transaction), so
  // it must not change while an earlier deposit could still complete —
  // otherwise that deposit would unlock the course under the wrong mode.
  const history = await getPawaPayTransactionsForReference("academy_fee", enrollment.id);
  if (history.some((t) => IN_PROGRESS_STATUSES.has(t.status))) {
    return { ok: false, message: t.payment.errors.alreadyPending };
  }
  await setEnrollmentChoice(enrollment.id, {
    learningMode,
    intakeId: intake?.id ?? null,
    teacherId: teacherAfterIntake(
      enrollment.teacherId,
      intakes.find((i) => i.id === enrollment.intakeId),
      intake ?? null
    ),
  });

  // Refer-a-friend: an unused reward lowers this payment. It's
  // reserved for this deposit below and only used up when it completes.
  const reward = await getAvailableReferralReward(studentId);
  const chargeCents = reward ? referralDiscountedCents(feeCents, reward.payPercent) : feeCents;

  const amount = (chargeCents / 100).toFixed(2);
  const depositId = crypto.randomUUID();

  await createPendingPawaPayTransaction({
    pawapayId: depositId,
    type: "deposit",
    amount,
    priceBeforeDiscount: reward ? (feeCents / 100).toFixed(2) : null,
    currency: "USD",
    payerMsisdn: prediction.phoneNumber,
    referenceType: "academy_fee",
    referenceId: enrollment.id,
  });
  if (reward) await reserveReferralReward(reward.id, depositId);

  let result;
  try {
    result = await initiateDeposit({
      depositId,
      phoneNumber: prediction.phoneNumber,
      provider: prediction.provider,
      amount,
      currency: "USD",
      customerMessage: "Academy course fee",
    });
  } catch (err) {
    await markPawaPayTransactionStatus(depositId, "FAILED", {});
    console.error("PawaPay initiate deposit failed:", err);
    await reportPawaPayUnreachable(err);
    return { ok: false, message: t.payment.errors.unreachable };
  }

  if (result.status === "REJECTED") {
    await markPawaPayTransactionStatus(depositId, "REJECTED", result.failureReason ?? {});
    await reportPawaPayRejection(result.failureReason?.failureCode);
    return {
      ok: false,
      message: result.failureReason?.failureMessage || t.payment.errors.rejected,
    };
  }

  revalidatePath(`/admin/academy/my-courses/${enrollment.id}`);
  return { ok: true };
}

// Fallback for when PawaPay's webhook callback is delayed or can't reach
// this server at all (no public HTTPS URL in local dev) — same reasoning as
// refreshStarlinkDepositStatusAction. Scoped to the caller's own enrollment
// via requireOwnEnrollment + a studentId match, so a viewer can't probe
// another student's payment status by guessing a depositId.
export async function refreshAcademyDepositStatusAction(pawapayId: string): Promise<{ status: string }> {
  const session = await requireRole(["viewer"]);
  const { studentId } = await requireOwnEnrollment(session);

  const tx = await getPawaPayTransactionByPawaPayId(pawapayId);
  if (!tx || tx.type !== "deposit" || tx.referenceType !== "academy_fee" || !tx.referenceId) {
    return { status: "UNKNOWN" };
  }

  const enrollment = await getAcademyEnrollmentById(tx.referenceId);
  if (!enrollment || enrollment.studentId !== studentId) return { status: "UNKNOWN" };

  if (tx.status === "COMPLETED" || tx.status === "FAILED") return { status: tx.status };

  const result = await checkDepositStatus(pawapayId);
  if (!result.found) return { status: tx.status };

  if (result.deposit.status === "COMPLETED" || result.deposit.status === "FAILED") {
    await markPawaPayTransactionStatus(
      pawapayId,
      result.deposit.status,
      result.deposit,
      result.deposit.payer?.accountDetails?.phoneNumber ?? null
    );
    await applyDepositOutcome(tx, result.deposit.status);
    revalidatePath(`/admin/academy/my-courses/${enrollment.id}`);
  }

  return { status: result.deposit.status };
}

// Lesson completion is entirely self-reported — no admin approval, no
// certificate-style review. Blocked if the course has an unpaid enrollment
// fee, mirroring the material-link lock on the same page.
export async function updateOwnProgressAction(formData: FormData) {
  const session = await requireRole(["viewer"]);
  const { studentId } = await requireOwnEnrollment(session);

  const enrollment = await getAcademyEnrollmentById(field(formData, "enrollmentId"));
  if (!enrollment || enrollment.studentId !== studentId) redirect("/admin/academy/my-courses");

  const course = await getCourseForEnrollment(enrollment);
  if (courseHasFee(course) && !enrollment.feePaid) redirect("/admin/academy/my-courses");

  const lessonId = field(formData, "lessonId");
  const lesson = course?.modules.flatMap((m) => m.lessons).find((l) => l.id === lessonId);
  if (!lesson || !lessonAvailability(enrollment, lesson, new Date()).available) {
    redirect(`/admin/academy/my-courses/${enrollment.id}`);
  }
  const completed = field(formData, "completed") === "true";
  const completedLessonIds = completed
    ? Array.from(new Set([...enrollment.completedLessonIds, lessonId]))
    : enrollment.completedLessonIds.filter((existingId) => existingId !== lessonId);

  await setEnrollmentCompletedLessons(enrollment.id, completedLessonIds);
  revalidatePath("/admin/academy/my-courses");
  revalidatePath("/admin/academy/progress");
  revalidatePath("/admin/dashboard");

  // Only ever redirect back into the student's own academy pages — never an
  // arbitrary submitted path — so the lesson page can send the student back
  // to itself instead of always bouncing to the top-level My Courses list.
  const redirectTo = field(formData, "redirectTo");
  redirect(redirectTo.startsWith("/admin/academy/") ? redirectTo : "/admin/academy/my-courses");
}

// A student enrolling themselves in another available course reuses their
// existing identity (name/email/phone from their own linked enrollment) —
// never a name/email typed into the form — since they already have a
// Student ID and shouldn't be able to mint a second identity for themselves.
export async function selfEnrollAction(formData: FormData) {
  const session = await requireRole(["viewer"]);
  const identity = await requireOwnEnrollment(session);

  const courseId = field(formData, "courseId");
  const course = await getAcademyCourseById(courseId);
  if (!course) redirect("/admin/academy/my-courses");

  // Asked once per learner, enrolled in this course or not: a submission
  // without (valid) answers is sent to the questions page, which posts back.
  if (course.collectsLearnerProfile && !(await getLearnerProfile(identity.studentId))) {
    const parsed = parseRegistrationAnswers(formData);
    if (!parsed.ok) {
      const query = new URLSearchParams({ course: courseId, intake: field(formData, "intakeId") });
      redirect(`/admin/academy/my-courses/enroll?${query}`);
    }
    await saveLearnerProfile(identity.studentId, parsed.answers);
    revalidatePath("/admin/academy/profile");
    revalidatePath("/admin/dashboard");
  }

  // Already enrolled: they only came to complete their profile (ProfilePrompt).
  const existing = await getEnrollmentsByStudentId(identity.studentId);
  if (existing.some((e) => e.courseId === courseId)) redirect("/admin/academy/my-courses");

  const intake = answerIntakeQuestion(
    intakeQuestion(course, await getIntakes(), todayIso()),
    field(formData, "intakeId")
  );
  if (intake === undefined) redirect("/admin/academy/my-courses?intake=unavailable");

  const enrollment: AcademyEnrollment = {
    id: crypto.randomUUID(),
    studentId: identity.studentId,
    studentName: identity.studentName,
    email: identity.email,
    phone: identity.phone,
    courseId,
    completedLessonIds: [],
    certificateIssued: false,
    certificateFileUrl: null,
    feePaid: false,
    feePaidAt: null,
    feePaidBy: null,
    learningMode: null,
    lessonAvailability: {},
    teacherId: intake?.teacherId ?? sharedTeacherId(existing),
    intakeId: intake?.id ?? null,
    createdAt: new Date().toISOString(),
    createdBy: session.userId,
  };

  await saveAcademyEnrollment(enrollment);
  revalidatePath("/admin/academy/my-courses");
  revalidatePath("/admin/dashboard");
  redirect("/admin/academy/my-courses");
}

// The learner's own test, if they may take it now; sends them back otherwise.
async function openTest(formData: FormData) {
  const session = await requireRole(["viewer"]);
  const { studentId } = await requireOwnEnrollment(session);

  const enrollment = await getAcademyEnrollmentById(field(formData, "enrollmentId"));
  if (!enrollment || enrollment.studentId !== studentId) redirect("/admin/academy/my-courses");

  const course = await getCourseForEnrollment(enrollment);
  const quizId = field(formData, "quizId");
  const quiz = findQuizById(course, quizId);
  const resultPath = `/admin/academy/my-courses/${enrollment.id}/quiz/${quizId}`;
  const now = new Date();
  if (!course || !quiz || !isQuizAvailable(quiz, now)) redirect(resultPath);

  const submissions = await getQuizSubmissionsForEnrollment(enrollment.id, course);
  const isRetake = submissions.some((s) => s.quizId === quizId);
  if (isRetake) {
    const standing = courseStanding(enrollment, course, submissions, now);
    if (!takeAgain(standing, quizId)) redirect(resultPath);
  }
  return { enrollment, course, quiz, attemptNumber: isRetake ? 2 : 1, resultPath, now };
}

// Starts the clock of a timed test. The questions are only shown after this.
export async function startQuizAction(formData: FormData) {
  const { enrollment, quiz, attemptNumber, resultPath, now } = await openTest(formData);
  if (quiz.timeLimitMinutes) {
    await startQuizAttempt(enrollment.id, quiz.id, attemptNumber, quiz.timeLimitMinutes, now);
  }
  revalidatePath(resultPath);
  redirect(attemptNumber > 1 ? `${resultPath}?retake=1` : resultPath);
}

// Keeps a timed test's answers while it is being taken, so that closing the
// page or losing the connection doesn't lose them.
export async function saveQuizAnswersAction(formData: FormData) {
  const { enrollment, quiz, attemptNumber, now } = await openTest(formData);
  const attempt = await getQuizAttempt(enrollment.id, quiz.id, attemptNumber);
  if (attempt && inTime(attempt.expiresAt, now)) await saveAttemptAnswers(attempt.id, readAnswers(quiz, formData));
}

// One attempt per quiz, plus a second one for module tests set to 2, or the
// exam's one retake 72 hours after a result below the pass mark
// (lib/academy/standing.ts) — identity fields on the submission (id,
// enrollmentId, quizId, submittedAt) are never overwritten (see the
// schema.ts comment on academyQuizSubmissions). Re-checks availability
// server-side since the "Take test" link being hidden is just UX.
export async function submitQuizAction(formData: FormData) {
  const { enrollment, course, quiz, attemptNumber, resultPath, now } = await openTest(formData);
  const quizId = quiz.id;

  // Only for a test that was started with a time limit.
  const attempt = await getQuizAttempt(enrollment.id, quizId, attemptNumber);
  const given = answersToMark(readAnswers(quiz, formData), attempt, now, formData.get("useSaved") === "1");

  // The attempt's own id: handing in twice (a click as the time runs out)
  // can't make two submissions.
  const submissionId = attempt?.id ?? crypto.randomUUID();
  const answers: QuizAnswer[] = quiz.questions.map((q) => {
    const base = {
      id: crypto.randomUUID(),
      submissionId,
      questionId: q.id,
      questionType: q.type,
      selectedOptionIndex: null,
      selectedOptionIndexes: null,
      freeTextResponse: null,
      aiScorePercent: null,
      aiRationale: null,
      aiGradedAt: null,
      aiError: null,
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: null,
    };

    if (q.type === "multiple_choice") {
      const selected = given[q.id]?.[0];
      const selectedOptionIndex = selected === undefined ? null : Number(selected);
      return {
        ...base,
        selectedOptionIndex,
        scorePercent: scoreMultipleChoice(q, selectedOptionIndex),
        aiGradingStatus: "not_applicable" as const,
        reviewStatus: "not_applicable" as const,
      };
    }

    if (q.type === "multiple_select") {
      const selectedOptionIndexes = (given[q.id] ?? []).map((v) => Number(v));
      return {
        ...base,
        selectedOptionIndexes,
        scorePercent: scoreMultipleSelect(q, selectedOptionIndexes),
        aiGradingStatus: "not_applicable" as const,
        reviewStatus: "not_applicable" as const,
      };
    }

    // free_text — a teacher or super admin reads it and sets the score.
    return {
      ...base,
      freeTextResponse: given[q.id]?.[0] ?? "",
      scorePercent: 0,
      aiGradingStatus: "not_applicable" as const,
      reviewStatus: "pending" as const,
    };
  });

  const hasFreeText = quiz.questions.some((q) => q.type === "free_text");
  const gradingStatus = hasFreeText ? "pending_review" : "graded";
  const submittedAt = new Date().toISOString();

  await createQuizSubmission(
    {
      id: submissionId,
      enrollmentId: enrollment.id,
      quizId,
      scorePercent: computeSubmissionScore(answers),
      gradingStatus,
      submittedAt,
      finalizedAt: gradingStatus === "graded" ? submittedAt : null,
      attempt: attemptNumber,
    },
    answers
  );
  if (hasFreeText && enrollment.teacherId) {
    await notifyStaffByPhone(
      { userId: enrollment.teacherId },
      { template: "grading_needed_text", dedupeKey: `grading:${submissionId}`, vars: { courseTitle: course.fr.title } }
    );
  }

  revalidatePath(resultPath);
  redirect(resultPath);
}

// A teacher or super admin sets the score of a written answer.
export async function adjustGradingAction(formData: FormData) {
  const session = await requireRole(["super_admin", "teacher"]);

  const answerId = field(formData, "answerId");
  const submissionId = field(formData, "submissionId");
  const scorePercent = Math.max(0, Math.min(100, Number(field(formData, "scorePercent")) || 0));
  const reviewNote = field(formData, "reviewNote") || undefined;

  const [answer, submission] = await Promise.all([getQuizAnswerById(answerId), getQuizSubmissionById(submissionId)]);
  if (!answer || !submission || answer.submissionId !== submission.id) throw new Error("Unknown answer.");
  if (!(await canGrade(session, await getAcademyEnrollmentById(submission.enrollmentId)))) {
    throw new Error("Not authorized.");
  }

  await updateQuizAnswerReview(answerId, {
    status: "adjusted",
    reviewedBy: session.userId,
    scorePercent,
    reviewNote,
  });
  await recomputeSubmissionScore(submissionId);

  revalidatePath(`/admin/academy/grading/${submissionId}`);
  revalidatePath("/admin/academy/grading");
}

