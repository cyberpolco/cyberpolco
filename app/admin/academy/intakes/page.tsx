import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import ListFilter, { FilterItem } from "@/app/admin/_components/ListFilter";
import DeleteButton from "@/app/admin/_components/DeleteButton";
import BackLink from "@/app/admin/_components/BackLink";
import { intakeStatus, type IntakeStatus } from "@/lib/academy/intakes";
import { deleteIntakeAction } from "@/lib/actions/intakes";
import { requireRole } from "@/lib/auth/rbac";
import { getAcademyCourses, getAcademyEnrollments } from "@/lib/db/academy";
import { getIntakes } from "@/lib/db/intakes";
import { getUsers } from "@/lib/db/users";
import { formatShortDate, todayIso } from "@/lib/starlink/billing";

const STATUS: Record<IntakeStatus, { label: string; className: string }> = {
  open: { label: "Open", className: "bg-status-good/15 text-status-good" },
  full: { label: "Full", className: "bg-status-warning/15 text-status-warning" },
  closed: { label: "Registration closed", className: "bg-brand-blue/10 text-brand-blue" },
  ended: { label: "Ended", className: "bg-black/5 text-brand-gray dark:bg-white/10 dark:text-white/60" },
};

export default async function IntakesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  await requireRole(["super_admin"]);
  const { saved, error } = await searchParams;
  const [intakes, courses, enrollments, users] = await Promise.all([
    getIntakes(),
    getAcademyCourses(),
    getAcademyEnrollments(),
    getUsers(),
  ]);
  const today = todayIso();
  const courseTitle = new Map(courses.map((c) => [c.id, c.en.title]));
  const teacherOf = (teacherId: string | null) => {
    const teacher = users.find((u) => u.id === teacherId);
    return teacher && (teacher.name || teacher.email);
  };

  return (
    <div>
      <BackLink href="/admin/academy" label="Back to Academy" />
      {saved === "1" && (
        <div className="mt-4 rounded-xl bg-brand-blue/10 p-4 text-sm text-brand-dark dark:text-white">Intake saved.</div>
      )}
      {error === "has-learners" && (
        <div className="mt-4 rounded-xl bg-brand-red/10 p-4 text-sm text-brand-red">
          This intake has students. Move them to another one first, then delete it.
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Intakes</h1>
        <Link
          href="/admin/academy/intakes/new"
          className="flex items-center gap-2 rounded-full bg-brand-red px-4 py-2 text-sm font-semibold text-white"
        >
          <Plus size={16} /> New intake
        </Link>
      </div>
      <p className="mt-1 max-w-2xl text-brand-gray dark:text-white/60">
        Each intake is one run of a course, with its own dates, places and teacher. Learners see it as
        &quot;Session&quot; in French. Once a course has an intake, classroom learners must join an open one to pay.
        Self-paced learners don&apos;t need one.
      </p>

      <div className="mt-6">
        <ListFilter
          placeholder="Search by intake, course or teacher"
          items={intakes.map((i) => ({
            id: i.id,
            text: [i.nameEn, i.nameFr, courseTitle.get(i.courseId), teacherOf(i.teacherId)].join(" "),
            tags: { status: intakeStatus(i, today), course: i.courseId },
          }))}
          selects={[
            {
              key: "status",
              all: "All statuses",
              options: Object.entries(STATUS).map(([value, { label }]) => ({ value, label })),
            },
            {
              key: "course",
              all: "All courses",
              options: courses
                .filter((c) => intakes.some((i) => i.courseId === c.id))
                .map((c) => ({ value: c.id, label: c.en.title })),
            },
          ]}
        >
          <div className="overflow-x-auto rounded-2xl border border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2">
            <table className="w-full text-left text-sm">
              <thead className="bg-brand-dark-2/5 text-xs uppercase tracking-wide text-brand-gray dark:bg-white/5 dark:text-white/60">
                <tr>
                  <th className="px-5 py-3">Intake</th>
                  <th className="px-5 py-3">Dates</th>
                  <th className="px-5 py-3">Register by</th>
                  <th className="px-5 py-3">Places taken</th>
                  <th className="px-5 py-3">Teacher</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="text-brand-gray dark:text-white/60">
                {[...intakes].reverse().map((i) => {
                  const status = STATUS[intakeStatus(i, today)];
                  const unpaid = enrollments.filter((e) => e.intakeId === i.id).length - i.taken;
                  return (
                    <FilterItem as="tr" id={i.id} key={i.id} className="border-t border-black/5 dark:border-white/10">
                      <td className="px-5 py-3">
                        <span className="block font-medium text-brand-dark dark:text-white">{i.nameEn}</span>
                        <span className="block text-xs">{courseTitle.get(i.courseId) ?? "(deleted course)"}</span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3">
                        {formatShortDate(i.startDate, "en")} to {formatShortDate(i.endDate, "en")}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3">{formatShortDate(i.registrationDeadline, "en")}</td>
                      <td className="px-5 py-3">
                        {i.taken}
                        {i.maxPlaces !== null && ` of ${i.maxPlaces}`}
                        {unpaid > 0 && <span className="block text-xs">+ {unpaid} not paid yet</span>}
                      </td>
                      <td className="px-5 py-3">{teacherOf(i.teacherId) ?? "Not set"}</td>
                      <td className="px-5 py-3">
                        <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.className}`}>
                          {status.label}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-3">
                          <Link
                            href={`/admin/academy/intakes/${i.id}/edit`}
                            aria-label={`Edit ${i.nameEn}`}
                            className="text-brand-blue"
                          >
                            <Pencil size={16} />
                          </Link>
                          <DeleteButton
                            action={deleteIntakeAction}
                            id={i.id}
                            confirmTitle="Delete this intake?"
                            confirmBody={`"${i.nameEn}" will be permanently removed. The course itself stays.`}
                          />
                        </div>
                      </td>
                    </FilterItem>
                  );
                })}
                {intakes.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center">
                      No intakes yet. Courses use the dates set on the course itself.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </ListFilter>
      </div>
      <p className="mt-3 text-xs text-brand-gray dark:text-white/60">
        A place is taken once the course is paid (straight away for free courses).
      </p>
    </div>
  );
}
