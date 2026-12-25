import Link from "next/link";
import { ChevronRight } from "lucide-react";
import BackLink from "@/app/admin/_components/BackLink";
import { requireRole } from "@/lib/auth/rbac";
import { getAcademyCourses } from "@/lib/db/academy";
import IntakeEditor from "../_components/IntakeEditor";

export default async function NewIntakePage({
  searchParams,
}: {
  searchParams: Promise<{ course?: string | string[] }>;
}) {
  await requireRole(["super_admin"]);
  const { course: courseId } = await searchParams;
  const courses = await getAcademyCourses();
  const course = courses.find((c) => c.id === courseId);

  return (
    <div className="max-w-2xl">
      <BackLink
        href={course ? "/admin/academy/intakes/new" : "/admin/academy/intakes"}
        label={course ? "Choose another course" : "Back to Intakes"}
      />
      <h1 className="mt-4 text-2xl font-bold text-brand-dark dark:text-white">New intake</h1>
      {course ? (
        <IntakeEditor course={course} />
      ) : (
        <>
          <p className="mt-1 text-brand-gray dark:text-white/60">Which course is it for?</p>
          <ul className="mt-6 space-y-2">
            {courses
              .sort((a, b) => a.en.title.localeCompare(b.en.title))
              .map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/admin/academy/intakes/new?course=${encodeURIComponent(c.id)}`}
                    className="flex items-center justify-between rounded-xl border border-black/5 bg-white p-4 text-sm font-medium text-brand-dark hover:border-brand-blue dark:border-white/10 dark:bg-brand-dark-2 dark:text-white"
                  >
                    {c.en.title} <ChevronRight size={16} />
                  </Link>
                </li>
              ))}
          </ul>
          {courses.length === 0 && (
            <p className="mt-6 text-sm text-brand-gray dark:text-white/60">Create a course first.</p>
          )}
        </>
      )}
    </div>
  );
}
