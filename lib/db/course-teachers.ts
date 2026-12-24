import { and, eq, notInArray } from "drizzle-orm";
import { db } from "./client";
import { academyCourseTeachers } from "./schema";

/** Which teacher may open which course, as given by a super admin. */
export async function getCourseTeachers(): Promise<{ courseId: string; teacherId: string }[]> {
  return db.select().from(academyCourseTeachers);
}

export async function getCourseIdsTaughtBy(teacherId: string): Promise<Set<string>> {
  const rows = await db.select().from(academyCourseTeachers).where(eq(academyCourseTeachers.teacherId, teacherId));
  return new Set(rows.map((r) => r.courseId));
}

/** Replaces the teacher's whole list. */
export async function setCoursesTaughtBy(teacherId: string, courseIds: string[]): Promise<void> {
  const mine = eq(academyCourseTeachers.teacherId, teacherId);
  await db
    .delete(academyCourseTeachers)
    .where(courseIds.length > 0 ? and(mine, notInArray(academyCourseTeachers.courseId, courseIds)) : mine);
  if (courseIds.length > 0) {
    await db
      .insert(academyCourseTeachers)
      .values(courseIds.map((courseId) => ({ courseId, teacherId })))
      .onConflictDoNothing();
  }
}
