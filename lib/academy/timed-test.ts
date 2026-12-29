import type { AcademyCourse, Quiz } from "@/lib/db/academy";
import { formatDateTime } from "@/lib/utils/date-format";

// Type-only imports from lib/db/academy: see the note in ./progress.ts.

export const MAX_TIME_LIMIT_MINUTES = 600;
/** For a slow connection: how long after the end answers still arrive in time. */
export const HAND_IN_GRACE_MS = 60_000;

/**
 * The moment the opening and closing rules apply to. A test being taken keeps
 * the rules of when it was started: closing doesn't cut anyone's time short.
 */
export function rulesTime(
  started: { startedAt: string } | undefined,
  taken: { attemptsUsed: number } | undefined,
  now: Date
): Date {
  const attemptNumber = taken ? 2 : 1;
  return started && (taken?.attemptsUsed ?? 0) < attemptNumber ? new Date(started.startedAt) : now;
}

/** Values by question id: option numbers, or the text of a written answer. */
export type GivenAnswers = Record<string, string[]>;

export function readAnswers(quiz: Quiz, formData: FormData): GivenAnswers {
  return Object.fromEntries(
    quiz.questions.map((q) => [q.id, formData.getAll(`question_${q.id}`).filter((v): v is string => typeof v === "string")])
  );
}

/**
 * When a started test ends: its own time limit, else when the test closes. The
 * exam's retake (its second attempt) isn't held to the closing date.
 */
export function attemptEnd(
  attempt: { expiresAt: string | null; attempt: number },
  quiz: Pick<Quiz, "id" | "closesAt">,
  course: Pick<AcademyCourse, "finalExam">
): string | null {
  if (attempt.expiresAt) return attempt.expiresAt;
  return attempt.attempt === 2 && course.finalExam?.id === quiz.id ? null : (quiz.closesAt ?? null);
}

/** Whether answers sent now still count. */
export function inTime(expiresAt: string | null, now: Date): boolean {
  return !expiresAt || now.getTime() <= new Date(expiresAt).getTime() + HAND_IN_GRACE_MS;
}

/**
 * The answers to mark. Without a clock, or in time, the ones sent; otherwise
 * the ones saved while there was still time.
 */
export function answersToMark(
  sent: GivenAnswers,
  attempt: { expiresAt: string | null; answers: GivenAnswers } | undefined,
  now: Date,
  useSaved = false
): GivenAnswers {
  if (!attempt) return sent;
  return useSaved || !inTime(attempt.expiresAt, now) ? attempt.answers : sent;
}

export type TestRuleChange = { title: string; rule: "Time limit" | "Attempts" | "Closing date"; before: string; after: string };

/** Time limits, attempts and closing dates a proposed course changes, for whoever approves it. */
export function testRuleChanges(live: AcademyCourse | undefined, proposed: AcademyCourse): TestRuleChange[] {
  const quizzes = (c: AcademyCourse | undefined) =>
    c ? [...c.modules.map((m) => m.test), c.finalExam].filter((q): q is Quiz => !!q) : [];
  const limit = (q: Quiz | undefined) => (q?.timeLimitMinutes ? `${q.timeLimitMinutes} min` : "none");
  const attempts = (q: Quiz | undefined) => String(q?.maxAttempts ?? 1);
  const closing = (q: Quiz | undefined) => (q?.closesAt ? formatDateTime(q.closesAt) : "none");
  const before = new Map(quizzes(live).map((q) => [q.id, q]));
  return quizzes(proposed)
    .flatMap((q): TestRuleChange[] => {
      const old = before.get(q.id);
      const title = q.title || "Untitled test";
      return [
        { title, rule: "Time limit", before: limit(old), after: limit(q) },
        { title, rule: "Attempts", before: attempts(old), after: attempts(q) },
        { title, rule: "Closing date", before: closing(old), after: closing(q) },
      ];
    })
    .filter((c) => c.before !== c.after);
}
