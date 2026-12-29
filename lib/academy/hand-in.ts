import crypto from "crypto";
import {
  createQuizSubmission,
  getAcademyEnrollmentById,
  type AcademyCourse,
  type AcademyEnrollment,
  type Quiz,
  type QuizAnswer,
} from "@/lib/db/academy";
import { getOpenAttempts } from "@/lib/db/quiz-attempts";
import { notifyStaffByPhone } from "@/lib/messaging/notify-staff";
import { getCourseForEnrollment } from "./enrollment-course";
import { computeSubmissionScore, findQuizById, scoreMultipleChoice, scoreMultipleSelect } from "./quiz";
import { attemptEnd, inTime, type GivenAnswers } from "./timed-test";

/** Marks a test and records it. Written answers wait for a teacher. */
export async function handIn({
  enrollment,
  course,
  quiz,
  attemptNumber,
  submissionId,
  given,
  submittedAt,
  now,
}: {
  enrollment: AcademyEnrollment;
  course: AcademyCourse;
  quiz: Quiz;
  attemptNumber: number;
  submissionId: string;
  given: GivenAnswers;
  submittedAt: string;
  now: Date;
}): Promise<void> {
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

  await createQuizSubmission(
    {
      id: submissionId,
      enrollmentId: enrollment.id,
      quizId: quiz.id,
      scorePercent: computeSubmissionScore(answers),
      gradingStatus,
      submittedAt,
      finalizedAt: gradingStatus === "graded" ? now.toISOString() : null,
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
}

/**
 * Hands in the saved answers of tests whose time ran out, or that closed,
 * while the student was away. For one enrollment, or everyone. Never throws:
 * the page it runs on, and the other students, must not suffer.
 */
export async function handInExpired(enrollmentId?: string): Promise<number> {
  const now = new Date();
  let done = 0;
  try {
    for (const attempt of await getOpenAttempts(enrollmentId)) {
      try {
        // Saves loading the course; attemptEnd below has the last word.
        if (attempt.expiresAt && inTime(attempt.expiresAt, now)) continue;
        const enrollment = await getAcademyEnrollmentById(attempt.enrollmentId);
        const course = enrollment && (await getCourseForEnrollment(enrollment));
        const quiz = findQuizById(course, attempt.quizId);
        if (!enrollment || !course || !quiz) continue;
        const end = attemptEnd(attempt, quiz, course);
        if (!end || inTime(end, now)) continue;
        await handIn({
          enrollment,
          course,
          quiz,
          attemptNumber: attempt.attempt,
          submissionId: attempt.id,
          given: attempt.answers,
          submittedAt: end,
          now,
        });
        done++;
      } catch (err) {
        console.error(`Failed to hand in test attempt ${attempt.id}:`, err);
      }
    }
  } catch (err) {
    console.error("Failed to look for tests to hand in:", err);
  }
  return done;
}
