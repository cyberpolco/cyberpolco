import type { SessionPayload } from "@/lib/auth/session";
import { getAcademyEnrollments, getSubmissionsPendingReview } from "@/lib/db/academy";
import { getCourseIdsTaughtBy } from "@/lib/db/course-teachers";

// What a teacher can reach in the Academy (super admins reach everything):
// - courses: only those a super admin gave them;
// - students: only those assigned to them (academyEnrollments.teacherId);
// - tests to grade: their own students', in their own courses.
// Every page and action staff use on a course or student must check these.

type Staff = Pick<SessionPayload, "userId" | "role">;

/** Null = every course. */
export async function reachableCourseIds(session: Staff): Promise<Set<string> | null> {
  if (session.role === "super_admin") return null;
  return session.role === "teacher" ? getCourseIdsTaughtBy(session.userId) : new Set();
}

export async function canOpenCourse(session: Staff, courseId: string): Promise<boolean> {
  const ids = await reachableCourseIds(session);
  return ids === null || ids.has(courseId);
}

export function canOpenStudent(session: Staff, enrollment: { teacherId: string | null }): boolean {
  if (session.role === "super_admin") return true;
  return session.role === "teacher" && enrollment.teacherId === session.userId;
}

export async function canGrade(
  session: Staff,
  enrollment: { teacherId: string | null; courseId: string } | undefined
): Promise<boolean> {
  if (!enrollment) return session.role === "super_admin";
  return canOpenStudent(session, enrollment) && canOpenCourse(session, enrollment.courseId);
}

/** Submissions waiting for this person to grade. */
export async function getSubmissionsToGrade(session: Staff) {
  const [submissions, enrollments, courseIds] = await Promise.all([
    getSubmissionsPendingReview(),
    getAcademyEnrollments(),
    reachableCourseIds(session),
  ]);
  if (courseIds === null) return submissions;
  const gradable = new Set(
    enrollments.filter((e) => canOpenStudent(session, e) && courseIds.has(e.courseId)).map((e) => e.id)
  );
  return submissions.filter((s) => gradable.has(s.enrollmentId));
}
