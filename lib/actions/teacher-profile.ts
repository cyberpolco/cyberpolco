"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity/log";
import { EMPTY_TEACHER_PROFILE, parseTeacherDetails, parseTeacherProfile } from "@/lib/academy/teacher-profile";
import { leaveEndedSession, requireRole } from "@/lib/auth/rbac";
import { getTeacherProfile, saveTeacherDetails, saveTeacherProfile } from "@/lib/db/teacher-profiles";
import { getAcademyCourses } from "@/lib/db/academy";
import { getUserById } from "@/lib/db/users";

type State = { ok: boolean; message: string } | null;

const phoneStamp = (changed: string[]) => (changed.includes("phone") ? { phoneUpdatedAt: new Date().toISOString() } : {});

/** Always the signed-in teacher's own profile: no id is taken from the form. */
export async function saveMyTeacherProfileAction(_: State, formData: FormData): Promise<State> {
  const session = await requireRole(["teacher"]);
  const user = await getUserById(session.userId);
  if (!user) return leaveEndedSession();

  const [saved, courses] = await Promise.all([getTeacherProfile(user.id), getAcademyCourses()]);
  const { qualifications, ownChanges } = saved ?? EMPTY_TEACHER_PROFILE;
  const parsed = parseTeacherProfile(
    formData,
    { name: user.name, phone: user.phone, qualifications },
    ownChanges,
    courses.map((c) => c.id)
  );
  if (!parsed.ok) return parsed;

  const { name, phone, changed, profile } = parsed;
  await saveTeacherProfile(user.id, { name, phone, ...phoneStamp(changed) }, profile);
  await logActivity(session, "teacher.profile_updated", {
    target: user.email,
    targetId: user.id,
    details: changed.length ? `Changed: ${changed.join(", ")}` : undefined,
  });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Profile saved." };
}

/** For what teachers can no longer change themselves. */
export async function saveTeacherDetailsAction(_: State, formData: FormData): Promise<State> {
  const session = await requireRole(["super_admin"]);
  const teacher = await getUserById(String(formData.get("teacherId") || ""));
  if (teacher?.role !== "teacher") return { ok: false, message: "Teacher not found." };

  const { qualifications } = (await getTeacherProfile(teacher.id)) ?? EMPTY_TEACHER_PROFILE;
  const parsed = parseTeacherDetails(formData, { name: teacher.name, phone: teacher.phone, qualifications });
  if (!parsed.ok) return parsed;

  const { details, changed } = parsed;
  if (changed.length === 0) return { ok: true, message: "Nothing to change." };
  await saveTeacherDetails(
    teacher.id,
    { name: details.name, phone: details.phone, ...phoneStamp(changed) },
    details.qualifications
  );
  await logActivity(session, "teacher.details_set", {
    target: teacher.email,
    targetId: teacher.id,
    details: `Changed: ${changed.join(", ")}`,
  });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Saved." };
}
