import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { AcademyCourse } from "@/lib/db/academy";
import { courseSteps } from "@/lib/academy/course-view";

/** Previous / next through a course in the staff "view as learner" pages. */
export default function CourseStepNav({ course, currentId }: { course: AcademyCourse; currentId: string }) {
  const steps = courseSteps(course);
  const index = steps.findIndex((s) => s.id === currentId);
  const prev = steps[index - 1];
  const next = steps[index + 1];

  return (
    <nav aria-label="Course steps" className="mt-8 grid gap-3 sm:grid-cols-2">
      {prev ? (
        <Link
          href={prev.href}
          className="flex min-h-12 min-w-0 items-center gap-2 rounded-full border border-black/10 px-5 text-sm font-semibold text-brand-dark hover:bg-black/5 dark:border-white/15 dark:text-white dark:hover:bg-white/10"
        >
          <ArrowLeft size={16} className="shrink-0" aria-hidden="true" />
          <span className="truncate">Previous: {prev.title}</span>
        </Link>
      ) : (
        <span className="hidden sm:block" />
      )}
      {next && (
        <Link
          href={next.href}
          className="flex min-h-12 min-w-0 items-center justify-between gap-2 rounded-full bg-brand-blue px-5 text-sm font-semibold text-white"
        >
          <span className="truncate">Next: {next.title}</span>
          <ArrowRight size={16} className="shrink-0" aria-hidden="true" />
        </Link>
      )}
    </nav>
  );
}
