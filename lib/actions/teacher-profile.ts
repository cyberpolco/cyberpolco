"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity/log";
import { parseTeacherProfile } from "@/lib/academy/teacher-profile";
import { leaveEndedSession, requireRole } from "@/lib/auth/rbac";
import { saveTeacherProfile } from "@/lib/db/teacher-profiles";
import { getUserById } from "@/lib/db/users";

/** Always the signed-in teacher's own profile: no id is taken from the form. */
export async function saveMyTeacherProfileAction(
  _: { ok: boolean; message: string } | null,
  formData: FormData
): Promise<{ ok: boolean; message: string }> {
  const session = await requireRole(["teacher"]);
  const user = await getUserById(session.userId);
  if (!user) return leaveEndedSession();

  const parsed = parseTeacherProfile(formData);
  if (!parsed.ok) return parsed;

  const { name, phone, profile } = parsed;
  const phoneChanged = phone !== user.phone;
  await saveTeacherProfile(
    user.id,
    { name, phone, ...(phoneChanged && { phoneUpdatedAt: new Date().toISOString() }) },
    profile
  );
  const changed = [name !== user.name && "name", phoneChanged && "phone"].filter(Boolean);
  await logActivity(session, "teacher.profile_updated", {
    target: user.email,
    targetId: user.id,
    details: changed.length ? `Changed: ${changed.join(", ")}` : undefined,
  });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Profile saved." };
}
