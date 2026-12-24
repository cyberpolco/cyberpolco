import { eq } from "drizzle-orm";
import { db } from "./client";
import { newShareCode } from "./referrals";
import { academyTeacherLinks, users } from "./schema";
import { possibleTeachers } from "@/lib/certificates/teacher";

// Each teacher's personal registration link (/academy/register?teacher=CODE).
// A learner who registers through it is assigned to that teacher.

/** The teacher's code, created on first use. */
export async function getOrCreateTeacherCode(teacherId: string): Promise<string> {
  // A collision (31^8 space) is vanishingly rare; retry a few times.
  for (let attempt = 0; attempt < 5; attempt++) {
    const [existing] = await db.select().from(academyTeacherLinks).where(eq(academyTeacherLinks.teacherId, teacherId));
    if (existing) return existing.code;
    const [row] = await db
      .insert(academyTeacherLinks)
      .values({ teacherId, code: newShareCode(), createdAt: new Date().toISOString() })
      .onConflictDoNothing()
      .returning();
    if (row) return row.code;
  }
  throw new Error(`Could not allocate a registration link for ${teacherId}.`);
}

/** Whose link this is. The link stops working once they are no longer a teacher. */
export async function getTeacherByCode(code: string): Promise<{ id: string; name: string } | undefined> {
  if (!code) return undefined;
  const rows = await db
    .select({ id: users.id, name: users.name, role: users.role })
    .from(academyTeacherLinks)
    .innerJoin(users, eq(users.id, academyTeacherLinks.teacherId))
    .where(eq(academyTeacherLinks.code, code.trim().toUpperCase()));
  const teacher = possibleTeachers(rows).find((u) => u.role === "teacher");
  return teacher ? { id: teacher.id, name: teacher.name!.trim() } : undefined;
}
