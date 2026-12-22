import crypto from "crypto";
import { and, desc, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "./client";
import { problems } from "./schema";

export type Problem = typeof problems.$inferSelect;
export type ProblemInput = Pick<Problem, "key" | "severity" | "title" | "details" | "link">;

const RESOLVED_RETENTION_DAYS = 90;

/** Opens the problem, or counts one more occurrence if it's already open. */
export async function recordProblem(input: ProblemInput, now: Date): Promise<Problem> {
  const at = now.toISOString();
  const [row] = await db
    .insert(problems)
    .values({ ...input, id: crypto.randomUUID(), firstAt: at, lastAt: at })
    .onConflictDoUpdate({
      target: problems.key,
      targetWhere: isNull(problems.resolvedAt),
      set: { count: sql`${problems.count} + 1`, lastAt: at, title: input.title, details: input.details },
    })
    .returning();
  return row;
}

/**
 * True for the one caller allowed to email about this problem now: nobody
 * has in the last `quietMs`. Atomic, so two failures at once send one email.
 */
export async function claimProblemEmail(id: string, now: Date, quietMs: number): Promise<boolean> {
  const claimed = await db
    .update(problems)
    .set({ emailedAt: now.toISOString() })
    .where(
      and(
        eq(problems.id, id),
        or(isNull(problems.emailedAt), lt(problems.emailedAt, new Date(now.getTime() - quietMs).toISOString()))
      )
    )
    .returning({ id: problems.id });
  return claimed.length > 0;
}

/** null puts problems back in the queue for the next daily summary. */
export async function setProblemsEmailedAt(ids: string[], at: string | null): Promise<void> {
  if (ids.length === 0) return;
  await db.update(problems).set({ emailedAt: at }).where(inArray(problems.id, ids));
}

/** Most recent first. */
export async function getOpenProblems(): Promise<Problem[]> {
  return db.select().from(problems).where(isNull(problems.resolvedAt)).orderBy(desc(problems.lastAt));
}

/** Open problems nobody has been emailed about since they last happened. */
export async function getUnreportedProblems(): Promise<Problem[]> {
  return db
    .select()
    .from(problems)
    .where(and(isNull(problems.resolvedAt), or(isNull(problems.emailedAt), gt(problems.lastAt, problems.emailedAt))))
    .orderBy(desc(problems.lastAt));
}

/** `by` is null when the site noticed by itself that the problem is over. */
export async function resolveProblems(ids: string[], by: string | null, now: Date): Promise<Problem[]> {
  if (ids.length === 0) return [];
  return db
    .update(problems)
    .set({ resolvedAt: now.toISOString(), resolvedBy: by })
    .where(and(inArray(problems.id, ids), isNull(problems.resolvedAt)))
    .returning();
}

export async function deleteOldResolvedProblems(now: Date): Promise<number> {
  const cutoff = new Date(now.getTime() - RESOLVED_RETENTION_DAYS * 86_400_000).toISOString();
  const deleted = await db.delete(problems).where(lt(problems.resolvedAt, cutoff)).returning({ id: problems.id });
  return deleted.length;
}
