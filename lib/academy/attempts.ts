import type { QuizSubmission } from "@/lib/db/academy";

// Type-only import from lib/db/academy: see the note in ./progress.ts.

type Attempt = Pick<QuizSubmission, "enrollmentId" | "quizId" | "attempt" | "scorePercent" | "gradingStatus">;

/**
 * One attempt per student and test: the one that counts. The best mark for a
 * module test, the last one for a final exam (its retake replaces the first).
 * An attempt still waiting for a teacher comes first: the mark isn't known yet.
 */
export function countedAttempts<T extends Attempt>(
  attempts: T[],
  examIds: ReadonlySet<string>
): (T & { attemptsUsed: number })[] {
  const groups = new Map<string, T[]>();
  for (const a of attempts) {
    const key = `${a.enrollmentId}:${a.quizId}`;
    groups.set(key, [...(groups.get(key) ?? []), a]);
  }
  return [...groups.values()].map((group) => {
    const byAttempt = [...group].sort((a, b) => b.attempt - a.attempt);
    const last = byAttempt[0];
    const waiting = byAttempt.find((a) => a.gradingStatus === "pending_review");
    const counted = examIds.has(last.quizId)
      ? last
      : (waiting ?? byAttempt.reduce((best, a) => (a.scorePercent > best.scorePercent ? a : best)));
    return { ...counted, attemptsUsed: last.attempt };
  });
}
