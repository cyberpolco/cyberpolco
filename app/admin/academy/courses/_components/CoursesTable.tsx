import Link from "next/link";
import { Eye, Pencil } from "lucide-react";
import DeleteButton from "@/app/admin/_components/DeleteButton";
import ListFilter, { FilterItem } from "@/app/admin/_components/ListFilter";
import { deleteAcademyCourseAction } from "@/lib/actions/academy";
import { courseHasFee, formatCoursePricing } from "@/lib/academy/pricing";
import { intakeStatus, type IntakeWithPlaces } from "@/lib/academy/intakes";
import { todayIso } from "@/lib/starlink/billing";
import type { AcademyCourse } from "@/lib/db/academy";

// Must stay a server component: `courses` holds the tests' right answers.
export default function CoursesTable({
  courses,
  intakes,
  pendingTargetIds,
  canDelete,
}: {
  courses: AcademyCourse[];
  intakes: IntakeWithPlaces[];
  pendingTargetIds: Set<string>;
  canDelete: boolean;
}) {
  const today = todayIso();
  const intakesLabel = (courseId: string) => {
    const own = intakes.filter((i) => i.courseId === courseId);
    const open = own.filter((i) => intakeStatus(i, today) === "open").length;
    return own.length ? `${own.length} (${open} open)` : "None";
  };

  return (
    <ListFilter
      placeholder="Search by title, Course ID or slug"
      items={courses.map((c) => ({
        id: c.id,
        text: [c.en.title, c.fr.title, c.courseId, c.slug].join(" "),
        tags: { price: courseHasFee(c) ? "paid" : "free" },
      }))}
      selects={[
        {
          key: "price",
          all: "Free and paid",
          options: [
            { value: "free", label: "Free" },
            { value: "paid", label: "Paid" },
          ],
        },
      ]}
    >
      <div className="overflow-hidden rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-brand-dark-2/5 dark:bg-white/5 text-xs uppercase tracking-wide text-brand-gray dark:text-white/60">
              <tr>
                <th className="px-5 py-3">Course ID</th>
                <th className="px-5 py-3">Title (EN)</th>
                <th className="px-5 py-3">Slug</th>
                <th className="px-5 py-3">Modules</th>
                <th className="px-5 py-3">Lessons</th>
                <th className="px-5 py-3">Intakes</th>
                <th className="px-5 py-3">Pricing</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((c) => (
                <FilterItem as="tr" id={c.id} key={c.id} className="border-t border-black/5 dark:border-white/10">
                  <td className="px-5 py-3 font-mono text-brand-gray dark:text-white/60">{c.courseId ?? "—"}</td>
                  <td className="px-5 py-3 font-medium text-brand-dark dark:text-white">
                    {c.en.title}
                    {pendingTargetIds.has(c.id) && (
                      <span className="ml-2 rounded-full bg-status-warning/15 px-2 py-0.5 text-xs font-semibold text-status-warning">
                        Pending review
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-brand-gray dark:text-white/60">{c.slug}</td>
                  <td className="px-5 py-3 text-brand-gray dark:text-white/60">{c.modules.length}</td>
                  <td className="px-5 py-3 text-brand-gray dark:text-white/60">
                    {c.modules.reduce((n, m) => n + m.lessons.length, 0)}
                  </td>
                  <td className="px-5 py-3 text-brand-gray dark:text-white/60">{intakesLabel(c.id)}</td>
                  <td className="px-5 py-3 text-brand-gray dark:text-white/60">
                    {formatCoursePricing(c)}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-3">
                      <Link
                        href={`/admin/academy/courses/${c.slug}/view`}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-brand-blue/30 px-3 py-1.5 text-xs font-semibold text-brand-blue hover:bg-brand-blue/10"
                      >
                        <Eye size={14} aria-hidden="true" /> View as learner
                      </Link>
                      <Link href={`/admin/academy/courses/${c.slug}/edit`} className="text-brand-blue">
                        <Pencil size={16} />
                      </Link>
                      {canDelete && (
                        <DeleteButton
                          action={deleteAcademyCourseAction}
                          id={c.id}
                          confirmTitle="Delete this course?"
                          confirmBody={`"${c.en.title}" and all its modules and lessons will be permanently removed.`}
                        />
                      )}
                    </div>
                  </td>
                </FilterItem>
              ))}
              {courses.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-brand-gray dark:text-white/60">
                    No courses yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </ListFilter>
  );
}
