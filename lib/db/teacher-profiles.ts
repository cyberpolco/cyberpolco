import { eq } from "drizzle-orm";
import { db } from "./client";
import { academyTeacherProfiles as profilesTable, users } from "./schema";
import { EMPTY_TEACHER_PROFILE, type TeacherProfile } from "@/lib/academy/teacher-profile";

const columns = {
  teaches: profilesTable.teaches,
  qualifications: profilesTable.qualifications,
  bio: profilesTable.bio,
  languages: profilesTable.languages,
  availableDays: profilesTable.availableDays,
  availableFrom: profilesTable.availableFrom,
  availableTo: profilesTable.availableTo,
  sharePhone: profilesTable.sharePhone,
  ownChanges: profilesTable.ownChanges,
};

export async function getTeacherProfile(teacherId: string): Promise<TeacherProfile | undefined> {
  const [row] = await db.select(columns).from(profilesTable).where(eq(profilesTable.teacherId, teacherId));
  return row;
}

export async function getTeacherProfiles(): Promise<Map<string, TeacherProfile>> {
  const rows = await db.select({ teacherId: profilesTable.teacherId, ...columns }).from(profilesTable);
  return new Map(rows.map(({ teacherId, ...profile }) => [teacherId, profile]));
}

type Account = { name: string | null; phone: string | null; phoneUpdatedAt?: string };

/** `phoneUpdatedAt` is left out when the number didn't change. */
export async function saveTeacherProfile(
  teacherId: string,
  account: Account,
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

/** A super admin's change: leaves everything else the teacher wrote as it is. */
export async function saveTeacherDetails(teacherId: string, account: Account, qualifications: string): Promise<void> {
  const values = {
    qualifications,
    updatedAt: new Date().toISOString(),
    // Without a number there is nothing left to share.
    ...(account.phone === null && { sharePhone: false }),
  };
  await db.batch([
    db.update(users).set(account).where(eq(users.id, teacherId)),
    db
      .insert(profilesTable)
      .values({ teacherId, ...EMPTY_TEACHER_PROFILE, ...values })
      .onConflictDoUpdate({ target: profilesTable.teacherId, set: values }),
  ]);
}

export async function deleteTeacherProfile(teacherId: string): Promise<void> {
  await db.delete(profilesTable).where(eq(profilesTable.teacherId, teacherId));
}
