import type { AcademyCourse, AcademyEnrollment, Quiz, QuizSubmission } from "@/lib/db/academy";
import { isQuizClosed } from "./quiz";

// Type-only imports from lib/db/academy: see the note in ./progress.ts.

export const DEFAULT_PASS_MARK = 60;
const EXAM_WEIGHT = 0.6;
export const RETAKE_WAIT_MS = 72 * 60 * 60 * 1000;

export type Standing = {
  lessonsDone: boolean;
  passMark: number;
  /** Null until every test is graded, and for courses without tests. */
  score: number | null;
  /** Tests not handed in yet, and ones waiting for a teacher. */
  testsToTake: Quiz[];
  testsToGrade: Quiz[];
  /** Whether the tests are passed ("none": the course has none). */
  result: "none" | "in_progress" | "passed" | "retake_waiting" | "retake_open" | "second_attempt" | "failed";
  /** Module tests set to 2 attempts and not closed, with one left and the first one graded. */
  secondAttempts: Quiz[];
  /** The exam's retake, and from when. Only below the pass mark. */
  retake: { quizId: string; opensAt: string } | null;
  /** Everything the certificate asks for. */
  eligible: boolean;
};

/** A test without questions can't be taken, so it doesn't count. */
function countedTests(course: AcademyCourse) {
  const withQuestions = (quiz: Quiz | null): quiz is Quiz => !!quiz && quiz.questions.length > 0;
  return {
    moduleTests: course.modules.map((m) => m.test).filter(withQuestions),
    exam: withQuestions(course.finalExam) ? course.finalExam : null,
  };
}

/**
 * Where a student stands towards the certificate. Module tests count 40%
 * (averaged), the final exam 60%; a course with only one kind counts it 100%.
 *
 * `submissions` holds the attempt that counts of each test
 * (getQuizSubmissionsForEnrollment): the best one of a module test, the last
 * one of the exam, whose retake replaces the first score even if it is lower.
 *
 * A closing date stops second attempts, not the exam's retake: that only opens
 * 72 hours after the result, so the date would often cancel it.
 */
export function courseStanding(
  enrollment: AcademyEnrollment,
  course: AcademyCourse,
  submissions: (Omit<QuizSubmission, "answers"> & { attemptsUsed?: number })[],
  now: Date
): Standing {
  const { moduleTests, exam } = countedTests(course);
  const tests = exam ? [...moduleTests, exam] : moduleTests;
  const lessons = course.modules.flatMap((m) => m.lessons);
  const lessonsDone = lessons.length > 0 && lessons.every((l) => enrollment.completedLessonIds.includes(l.id));
  const passMark = course.passMark ?? DEFAULT_PASS_MARK;
  const byQuiz = new Map(submissions.map((s) => [s.quizId, s]));

  const base = {
    lessonsDone,
    passMark,
    score: null,
    testsToTake: tests.filter((q) => !byQuiz.has(q.id)),
    testsToGrade: tests.filter((q) => byQuiz.get(q.id)?.gradingStatus === "pending_review"),
    // A certificate already issued settles the score.
    secondAttempts: enrollment.certificateIssued
      ? []
      : moduleTests.filter((q) => {
          const taken = byQuiz.get(q.id);
          return q.maxAttempts === 2 && !isQuizClosed(q, now) && taken?.gradingStatus === "graded" && (taken.attemptsUsed ?? taken.attempt) < 2;
        }),
    retake: null,
    eligible: false,
  };
  if (tests.length === 0) return { ...base, result: "none", eligible: lessonsDone };
  if (base.testsToTake.length || base.testsToGrade.length) return { ...base, result: "in_progress" };

  const scoreOf = (quiz: Quiz) => byQuiz.get(quiz.id)!.scorePercent;
  const moduleAverage = moduleTests.length
    ? moduleTests.reduce((sum, q) => sum + scoreOf(q), 0) / moduleTests.length
    : null;
  let exact = moduleAverage ?? 0;
  if (exam) exact = moduleAverage === null ? scoreOf(exam) : moduleAverage * (1 - EXAM_WEIGHT) + scoreOf(exam) * EXAM_WEIGHT;
  const score = Math.round(exact);
  if (score >= passMark) return { ...base, score, result: "passed", eligible: lessonsDone };

  // Module tests have only the attempts they are set to.
  if (!exam || byQuiz.get(exam.id)!.attempt > 1) {
    return { ...base, score, result: base.secondAttempts.length ? "second_attempt" : "failed" };
  }

  const taken = tests.map((q) => byQuiz.get(q.id)!);
  const finalAt = Math.max(...taken.map((s) => new Date(s.finalizedAt ?? s.submittedAt).getTime()));
  const opensAt = new Date(finalAt + RETAKE_WAIT_MS);
  return {
    ...base,
    score,
    result: opensAt <= now ? "retake_open" : "retake_waiting",
    retake: { quizId: exam.id, opensAt: opensAt.toISOString() },
  };
}

/** Whether a test already handed in may be taken again now, and under which rule. */
export function takeAgain(standing: Standing, quizId: string): "retake" | "second_attempt" | null {
  if (standing.result === "retake_open" && standing.retake?.quizId === quizId) return "retake";
  return standing.secondAttempts.some((q) => q.id === quizId) ? "second_attempt" : null;
}

/**
 * Whether the right answers may be shown for a test already handed in. The
 * final exam's stay hidden until it can't be retaken any more; so do those of
 * a module test with an attempt left.
 */
export function canShowAnswers(standing: Standing, course: AcademyCourse, quizId: string): boolean {
  if (standing.retake?.quizId === quizId) return false;
  if (standing.secondAttempts.some((q) => q.id === quizId)) return false;
  // Its first attempt may be the one being graded.
  if (standing.testsToGrade.some((q) => q.id === quizId && q.maxAttempts === 2)) return false;
  return !(course.finalExam?.id === quizId && standing.result === "in_progress");
}
