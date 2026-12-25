import { eq } from "drizzle-orm";
import { db } from "./client";
import { academyTeacherProfiles as profilesTable, users } from "./schema";
import type { TeacherProfile } from "@/lib/academy/teacher-profile";

const columns = {
  speciality: profilesTable.speciality,
  qualifications: profilesTable.qualifications,
  bio: profilesTable.bio,
  languages: profilesTable.languages,
  availability: profilesTable.availability,
  sharePhone: profilesTable.sharePhone,
};

export async function getTeacherProfile(teacherId: string): Promise<TeacherProfile | undefined> {
  const [row] = await db.select(columns).from(profilesTable).where(eq(profilesTable.teacherId, teacherId));
  return row;
}

export async function getTeacherProfiles(): Promise<Map<string, TeacherProfile>> {
  const rows = await db.select({ teacherId: profilesTable.teacherId, ...columns }).from(profilesTable);
  return new Map(rows.map(({ teacherId, ...profile }) => [teacherId, profile]));
}

/** `phoneUpdatedAt` is left out when the number didn't change. */
export async function saveTeacherProfile(
  teacherId: string,
  account: { name: string; phone: string | null; phoneUpdatedAt?: string },
  profile: TeacherProfile
): Promise<void> {
  const values = { ...profile, updatedAt: new Date().toISOString() };
  // One transaction: the name and the rest of the form are saved together.
  await db.batch([
    db.update(users).set(account).where(eq(users.id, teacherId)),
    db
      .insert(profilesTable)
      .values({ teacherId, ...values })
      .onConflictDoUpdate({ target: profilesTable.teacherId, set: values }),
  ]);
}

export async function deleteTeacherProfile(teacherId: string): Promise<void> {
  await db.delete(profilesTable).where(eq(profilesTable.teacherId, teacherId));
}
