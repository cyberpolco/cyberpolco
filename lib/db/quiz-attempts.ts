import crypto from "crypto";
import { and, eq } from "drizzle-orm";
import { db } from "./client";
import { academyQuizAttempts } from "./schema";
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
