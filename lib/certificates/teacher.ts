import type { User } from "@/lib/db/users";

type Account = Pick<User, "id" | "name" | "role">;

/** Accounts that can be named as a teacher: they need a name to print. */
export function possibleTeachers<T extends Account>(users: T[]): T[] {
  return users.filter((u) => (u.role === "teacher" || u.role === "super_admin") && u.name?.trim());
}

/** For a new course: the teacher of all the learner's other courses, if they share one. */
export function sharedTeacherId(enrollments: { teacherId: string | null }[]): string | null {
  const ids = new Set(enrollments.flatMap((e) => e.teacherId ?? []));
  return ids.size === 1 ? [...ids][0] : null;
}

/** The student's own teacher, else the course's creator if they are a teacher. */
export function teacherFor<T extends Account>(
  enrollment: { teacherId: string | null },
  course: { createdBy: string | null },
  users: T[]
): T | undefined {
  const teachers = possibleTeachers(users);
  if (enrollment.teacherId) return teachers.find((u) => u.id === enrollment.teacherId);
  return teachers.find((u) => u.id === course.createdBy && u.role === "teacher");
}
