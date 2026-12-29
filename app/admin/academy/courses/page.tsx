import Link from "next/link";
import { Plus } from "lucide-react";
import { getAcademyCourses } from "@/lib/db/academy";
import { getPendingChanges } from "@/lib/db/pending-changes";
import { getIntakes } from "@/lib/db/intakes";
import { reachableCourseIds } from "@/lib/academy/teacher-access";
import { requireRole } from "@/lib/auth/rbac";
import BackLink from "@/app/admin/_components/BackLink";
import CoursesTable from "./_components/CoursesTable";

export default async function AcademyCoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ pending?: string }>;
}) {
  const session = await requireRole(["super_admin", "teacher"]);
  const { pending } = await searchParams;

  const [allCourses, pendingChanges, reachable, intakes] = await Promise.all([
    getAcademyCourses(),
    getPendingChanges("pending"),
    reachableCourseIds(session),
    getIntakes(),
  ]);
  const courses = reachable ? allCourses.filter((c) => reachable.has(c.id)) : allCourses;
  const pendingTargetIds = new Set(
    pendingChanges.filter((c) => c.targetTable === "academy_course").map((c) => c.targetId)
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
        <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Courses</h1>
        {session.role === "super_admin" && (
          <Link
            href="/admin/academy/courses/new"
            className="flex items-center gap-2 rounded-full bg-brand-red px-4 py-2 text-sm font-semibold text-white"
          >
            <Plus size={16} /> New course
          </Link>
        )}
      </div>
      {session.role === "teacher" && (
        <p className="mt-1 text-brand-gray dark:text-white/60">
          The courses you teach. A super admin gives access to others.
        </p>
      )}

      <div className="mt-6">
        <CoursesTable
          courses={courses}
          intakes={intakes}
          pendingTargetIds={pendingTargetIds}
          canDelete={session.role === "super_admin"}
        />
      </div>
    </div>
  );
}
