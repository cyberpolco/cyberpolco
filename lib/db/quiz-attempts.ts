import crypto from "crypto";
import { and, eq, notExists } from "drizzle-orm";
import { db } from "./client";
import { academyQuizAttempts, academyQuizSubmissions } from "./schema";
import type { GivenAnswers } from "@/lib/academy/timed-test";

export type QuizAttempt = typeof academyQuizAttempts.$inferSelect;

const matching = (enrollmentId: string, quizId: string, attempt: number) =>
  and(
    eq(academyQuizAttempts.enrollmentId, enrollmentId),
    eq(academyQuizAttempts.quizId, quizId),
    eq(academyQuizAttempts.attempt, attempt)
  );

export async function getQuizAttempt(
  enrollmentId: string,
  quizId: string,
  attempt: number
): Promise<QuizAttempt | undefined> {
  const [row] = await db.select().from(academyQuizAttempts).where(matching(enrollmentId, quizId, attempt));
  return row;
}

/** The first answers of a test without a time limit. */
export async function saveFirstAnswers(
  enrollmentId: string,
  quizId: string,
  attempt: number,
  answers: GivenAnswers,
  now: Date
): Promise<void> {
  await db
    .insert(academyQuizAttempts)
    .values({ id: crypto.randomUUID(), enrollmentId, quizId, attempt, startedAt: now.toISOString(), expiresAt: null, answers })
    .onConflictDoUpdate({
      target: [academyQuizAttempts.enrollmentId, academyQuizAttempts.quizId, academyQuizAttempts.attempt],
      set: { answers },
    });
}

/** Started and not handed in, for one enrollment or everyone. */
export function openAttemptsQuery(enrollmentId?: string) {
  // Not by id: a test without a time limit can be handed in before its first save.
  const handedIn = db
    .select({ id: academyQuizSubmissions.id })
    .from(academyQuizSubmissions)
    .where(
      and(
        eq(academyQuizSubmissions.enrollmentId, academyQuizAttempts.enrollmentId),
        eq(academyQuizSubmissions.quizId, academyQuizAttempts.quizId),
        eq(academyQuizSubmissions.attempt, academyQuizAttempts.attempt)
      )
    );
  return db
    .select()
    .from(academyQuizAttempts)
    .where(and(enrollmentId ? eq(academyQuizAttempts.enrollmentId, enrollmentId) : undefined, notExists(handedIn)));
}

export async function getOpenAttempts(enrollmentId?: string): Promise<QuizAttempt[]> {
  return openAttemptsQuery(enrollmentId);
}

/** Tests this learner has started, handed in or not. */
export async function getStartedQuizIds(enrollmentId: string): Promise<Set<string>> {
  const rows = await db
    .select({ quizId: academyQuizAttempts.quizId })
    .from(academyQuizAttempts)
    .where(eq(academyQuizAttempts.enrollmentId, enrollmentId));
  return new Set(rows.map((r) => r.quizId));
}

/** Starts the clock. Starting again changes nothing: the first start counts. */
export async function startQuizAttempt(
  enrollmentId: string,
  quizId: string,
  attempt: number,
  minutes: number,
  now: Date
): Promise<void> {
  await db
    .insert(academyQuizAttempts)
    .values({
      id: crypto.randomUUID(),
      enrollmentId,
      quizId,
      attempt,
      startedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + minutes * 60_000).toISOString(),
      answers: {},
    })
    .onConflictDoNothing();
}

export async function saveAttemptAnswers(id: string, answers: GivenAnswers): Promise<void> {
  await db.update(academyQuizAttempts).set({ answers }).where(eq(academyQuizAttempts.id, id));
}
