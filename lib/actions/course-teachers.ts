"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity/log";
import { requireRole } from "@/lib/auth/rbac";
import { getAcademyCourses } from "@/lib/db/academy";
import { setCoursesTaughtBy } from "@/lib/db/course-teachers";
import { getUserById } from "@/lib/db/users";

export async function setTeacherCoursesAction(
  _: { ok: boolean; message: string } | null,
  formData: FormData
): Promise<{ ok: boolean; message: string }> {
  const session = await requireRole(["super_admin"]);
  const teacher = await getUserById(String(formData.get("teacherId") ?? ""));
  if (teacher?.role !== "teacher") return { ok: false, message: "This account is no longer a teacher." };

  const chosen = new Set(formData.getAll("courseIds").map(String));
  const courses = (await getAcademyCourses()).filter((c) => chosen.has(c.id));
  await setCoursesTaughtBy(teacher.id, courses.map((c) => c.id));
  await logActivity(session, "teacher.courses_set", {
    target: teacher.name || teacher.email,
    targetId: teacher.id,
    details: courses.map((c) => c.en.title).join(", ") || "No courses",
  });
  revalidatePath("/admin/academy", "layout");
  return { ok: true, message: "Saved." };
}
