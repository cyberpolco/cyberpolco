import { getAcademyCourses, getDistinctStudents } from "@/lib/db/academy";
import { possibleTeachers } from "@/lib/certificates/teacher";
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

  const [courses, existingStudents, users] = await Promise.all([
    getAcademyCourses(),
    getDistinctStudents(),
    getUsers(),
  ]);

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
            teachers={possibleTeachers(users).map((u) => ({ id: u.id, name: u.name! }))}
            existingStudents={existingStudents}
            defaultStudentId={existingStudents.some((s) => s.studentId === student) ? student : undefined}
          />
        </div>
      )}
    </div>
  );
}
