import Link from "next/link";
import { Plus } from "lucide-react";
import { getAcademyEnrollments, getAcademyCourses, getSubmissionResults } from "@/lib/db/academy";
import { getPendingChanges } from "@/lib/db/pending-changes";
import { progressPercent } from "@/lib/academy/progress";
import { gradeSummary, testGrades } from "@/lib/academy/grades";
import { courseStanding } from "@/lib/academy/standing";
import { possibleTeachers } from "@/lib/certificates/teacher";
import { getIntakes } from "@/lib/db/intakes";
import { getUsers } from "@/lib/db/users";
import { canOpenStudent } from "@/lib/academy/teacher-access";
import { requireRole } from "@/lib/auth/rbac";
import BackLink from "@/app/admin/_components/BackLink";
import StudentsTable from "@/app/admin/academy/students/_components/StudentsTable";

export default async function AcademyStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ pending?: string }>;
}) {
  const session = await requireRole(["super_admin", "teacher"]);
  const { pending } = await searchParams;

  const courses = await getAcademyCourses();
  const [allEnrollments, pendingChanges, submissions, users, intakes] = await Promise.all([
    getAcademyEnrollments(),
    getPendingChanges("pending"),
    getSubmissionResults(courses),
    getUsers(),
    getIntakes(),
  ]);
  const enrollments = allEnrollments.filter((e) => canOpenStudent(session, e));
  const courseById = new Map(courses.map((c) => [c.id, c]));
  // An account is linked to one enrollment, but the student may have others.
  const loginByEnrollment = new Map(
    users.filter((u) => u.viewerType === "academy_student").map((u) => [u.linkedId, u.email])
  );
  const loginIds = Object.fromEntries(
    enrollments.flatMap((e) => {
      const own = allEnrollments.filter((o) => o.studentId === e.studentId);
      const login = own.map((o) => loginByEnrollment.get(o.id)).find(Boolean);
      return login ? [[e.studentId, login]] : [];
    })
  );
  const now = new Date();
  const readyIds = new Set<string>();
  const rows = Object.fromEntries(
    enrollments.map((e) => {
      const course = courseById.get(e.courseId);
      const own = submissions.filter((s) => s.enrollmentId === e.id);
      const standing = course && courseStanding(e, course, own, now);
      if (standing?.eligible && !e.certificateIssued) readyIds.add(e.id);
      return [
        e.id,
        {
          course: course?.en.title ?? "—",
          progress: progressPercent(e, course),
          grade: course && standing ? gradeSummary(testGrades(course, own), standing) : null,
        },
      ];
    })
  );
  const pendingTargetIds = new Set(
    pendingChanges.filter((c) => c.targetTable === "academy_enrollment").map((c) => c.targetId)
  );

  return (
    <div>
      <BackLink href="/admin/academy" label="Back to Academy" />

      {pending === "1" && (
        <div className="mt-4 rounded-xl bg-brand-blue/10 p-4 text-sm text-brand-dark dark:text-white">
          Your changes have been submitted for super_admin approval.
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Students</h1>
        {session.role === "super_admin" && (
          <Link
            href="/admin/academy/students/new"
            className="flex items-center gap-2 rounded-full bg-brand-red px-4 py-2 text-sm font-semibold text-white"
          >
            <Plus size={16} /> New student
          </Link>
        )}
      </div>

      <div className="mt-6">
        <StudentsTable
          enrollments={enrollments}
          rows={rows}
          loginIds={loginIds}
          // Only those with students here: a teacher sees their own groups.
          intakes={intakes
            .filter((i) => enrollments.some((e) => e.intakeId === i.id))
            .map((i) => ({ id: i.id, name: i.nameEn, course: courseById.get(i.courseId)?.en.title ?? "—" }))}
          pendingTargetIds={pendingTargetIds}
          readyIds={readyIds}
          teachers={possibleTeachers(users).map((u) => ({ id: u.id, name: u.name! }))}
          showTeachers={session.role === "super_admin"}
          canDelete={session.role === "super_admin"}
        />
      </div>
    </div>
  );
}
