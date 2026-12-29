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

export type TestRuleChange = { title: string; rule: "Time limit" | "Attempts"; before: string; after: string };

/** Time limits and attempts a proposed course changes, for whoever approves it. */
export function testRuleChanges(live: AcademyCourse | undefined, proposed: AcademyCourse): TestRuleChange[] {
  const quizzes = (c: AcademyCourse | undefined) =>
    c ? [...c.modules.map((m) => m.test), c.finalExam].filter((q): q is Quiz => !!q) : [];
  const limit = (q: Quiz | undefined) => (q?.timeLimitMinutes ? `${q.timeLimitMinutes} min` : "none");
  const attempts = (q: Quiz | undefined) => String(q?.maxAttempts ?? 1);
  const before = new Map(quizzes(live).map((q) => [q.id, q]));
  return quizzes(proposed)
    .flatMap((q): TestRuleChange[] => {
      const old = before.get(q.id);
      const title = q.title || "Untitled test";
      return [
        { title, rule: "Time limit", before: limit(old), after: limit(q) },
        { title, rule: "Attempts", before: attempts(old), after: attempts(q) },
      ];
    })
    .filter((c) => c.before !== c.after);
}
