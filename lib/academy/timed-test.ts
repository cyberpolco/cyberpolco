import type { AcademyCourse, Quiz } from "@/lib/db/academy";

// Type-only imports from lib/db/academy: see the note in ./progress.ts.

export const MAX_TIME_LIMIT_MINUTES = 600;
/** For a slow connection: how long after the end answers still arrive in time. */
export const HAND_IN_GRACE_MS = 60_000;

/** Values by question id: option numbers, or the text of a written answer. */
export type GivenAnswers = Record<string, string[]>;

export function readAnswers(quiz: Quiz, formData: FormData): GivenAnswers {
  return Object.fromEntries(
    quiz.questions.map((q) => [q.id, formData.getAll(`question_${q.id}`).filter((v): v is string => typeof v === "string")])
  );
}

/** Whether answers sent now still count. */
export function inTime(expiresAt: string, now: Date): boolean {
  return now.getTime() <= new Date(expiresAt).getTime() + HAND_IN_GRACE_MS;
}

/**
 * The answers to mark. Without a clock, or in time, the ones sent; otherwise
 * the ones saved while there was still time.
 */
export function answersToMark(
  sent: GivenAnswers,
  attempt: { expiresAt: string; answers: GivenAnswers } | undefined,
  now: Date,
  useSaved = false
): GivenAnswers {
  if (!attempt) return sent;
  return useSaved || !inTime(attempt.expiresAt, now) ? attempt.answers : sent;
}

export type TimeLimitChange = { title: string; before: number | null; after: number | null };

/** Time limits a proposed course changes, for whoever approves it. */
export function timeLimitChanges(live: AcademyCourse | undefined, proposed: AcademyCourse): TimeLimitChange[] {
  const quizzes = (c: AcademyCourse | undefined) =>
    c ? [...c.modules.map((m) => m.test), c.finalExam].filter((q): q is Quiz => !!q) : [];
  const before = new Map(quizzes(live).map((q) => [q.id, q.timeLimitMinutes ?? null]));
  return quizzes(proposed)
    .map((q) => ({ title: q.title || "Untitled test", before: before.get(q.id) ?? null, after: q.timeLimitMinutes ?? null }))
    .filter((c) => c.before !== c.after);
}
