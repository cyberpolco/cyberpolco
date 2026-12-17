import { eq } from "drizzle-orm";
import { db } from "./client";
import { academyLearnerProfiles } from "./schema";

// Raw answers include guardian contacts: never pass them to a client
// component. Use describeAnswers (lib/academy/registration-questions.ts) to
// keep only what the viewer may see.
export async function getLearnerProfile(studentId: string): Promise<Record<string, string> | undefined> {
  const [row] = await db
    .select({ answers: academyLearnerProfiles.answers })
    .from(academyLearnerProfiles)
    .where(eq(academyLearnerProfiles.studentId, studentId));
  return row?.answers;
}

export async function saveLearnerProfile(studentId: string, answers: Record<string, string>): Promise<void> {
  const now = new Date().toISOString();
  await db
    .insert(academyLearnerProfiles)
    .values({ studentId, answers, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: academyLearnerProfiles.studentId, set: { answers, updatedAt: now } });
}

export async function deleteLearnerProfile(studentId: string): Promise<void> {
  await db.delete(academyLearnerProfiles).where(eq(academyLearnerProfiles.studentId, studentId));
}
