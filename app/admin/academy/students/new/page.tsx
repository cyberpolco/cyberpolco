import { getAcademyCourses, getDistinctStudents } from "@/lib/db/academy";
import { possibleTeachers } from "@/lib/certificates/teacher";
import { getIntakes } from "@/lib/db/intakes";
import { intakeStatus } from "@/lib/academy/intakes";
import { todayIso } from "@/lib/starlink/billing";
import { getUsers } from "@/lib/db/users";
import { requireRole } from "@/lib/auth/rbac";
import EnrollmentForm from "@/app/admin/academy/students/_components/EnrollmentForm";
import BackLink from "@/app/admin/_components/BackLink";

export default async function NewEnrollmentPage({
  searchParams,
}: {
  searchParams: Promise<{ student?: string }>;
}) {
  await requireRole(["super_admin"]);
  const { student } = await searchParams;

  const [courses, existingStudents, users, intakes] = await Promise.all([
    getAcademyCourses(),
    getDistinctStudents(),
    getUsers(),
    getIntakes(),
  ]);
  const today = todayIso();

  return (
    <div>
      <BackLink href="/admin/academy/students" label="Back to Students" />

      <h1 className="mt-4 text-2xl font-bold text-brand-dark dark:text-white">{student ? "Enroll in a course" : "New student"}</h1>
      {courses.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-black/15 dark:border-white/15 p-6 text-sm text-brand-gray dark:text-white/60">
          Create a course first before enrolling students.
        </p>
      ) : (
        <div className="mt-6 max-w-lg">
          <EnrollmentForm
            courses={courses}
            intakes={intakes.flatMap((i) => {
              const status = intakeStatus(i, today);
              if (status === "ended") return [];
              return { id: i.id, courseId: i.courseId, label: status === "open" ? i.nameEn : `${i.nameEn} (${status})` };
            })}
            teachers={possibleTeachers(users).map((u) => ({ id: u.id, name: u.name! }))}
            existingStudents={existingStudents}
            defaultStudentId={existingStudents.some((s) => s.studentId === student) ? student : undefined}
          />
        </div>
      )}
    </div>
  );
}
