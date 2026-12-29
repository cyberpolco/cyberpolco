import { ChevronDown, Plus } from "lucide-react";
import DeleteButton from "@/app/admin/_components/DeleteButton";
import { intakeStatus, type Intake, type IntakeStatus, type IntakeWithPlaces } from "@/lib/academy/intakes";
import { deleteIntakeAction } from "@/lib/actions/intakes";
import { possibleTeachers } from "@/lib/certificates/teacher";
import { getAcademyEnrollments, type AcademyCourse } from "@/lib/db/academy";
import { getCourseTeachers } from "@/lib/db/course-teachers";
import { getUsers } from "@/lib/db/users";
import { formatShortDate, todayIso } from "@/lib/starlink/billing";
import { toDatetimeLocalValue } from "@/lib/utils/date-format";
import IntakeForm from "./IntakeForm";

const STATUS: Record<IntakeStatus, { label: string; className: string }> = {
  open: { label: "Open", className: "bg-status-good/15 text-status-good" },
  full: { label: "Full", className: "bg-status-warning/15 text-status-warning" },
  closed: { label: "Registration closed", className: "bg-brand-blue/10 text-brand-blue" },
  ended: { label: "Ended", className: "bg-black/5 text-brand-gray dark:bg-white/10 dark:text-white/60" },
};

const CARD = "group rounded-2xl border border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2";
const SUMMARY = "flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1 p-4 [&::-webkit-details-marker]:hidden";

/** A course's intakes, on its edit page. Super admins only. Each has its own form, outside the course's. */
export default async function IntakesSection({ course, intakes }: { course: AcademyCourse; intakes: IntakeWithPlaces[] }) {
  const [users, courseTeachers, enrollments] = await Promise.all([
    getUsers(),
    getCourseTeachers(),
    getAcademyEnrollments(),
  ]);
  const today = todayIso();
  const canOpen = new Set(courseTeachers.filter((ct) => ct.courseId === course.id).map((ct) => ct.teacherId));
  const teachers = possibleTeachers(users).map((u) => ({
    id: u.id,
    name: u.role === "teacher" && !canOpen.has(u.id) ? `${u.name} (can't open this course yet)` : u.name!,
  }));

  // Only ids and titles: the course holds the tests' right answers.
  const groupsFor = (intake?: Intake) => {
    const item = (kind: "lesson" | "test", { id, title }: { id: string; title: string }) => ({
      id,
      kind,
      title,
      opensAt: toDatetimeLocalValue(intake?.openingDates[id] ?? null),
      closesAt: toDatetimeLocalValue(intake?.closingDates[id] ?? null),
    });
    return [
      ...course.modules.map((m) => ({
        id: m.id,
        title: m.title,
        items: [...m.lessons.map((l) => item("lesson", l)), ...(m.test ? [item("test", m.test)] : [])],
      })),
      ...(course.finalExam ? [{ id: "final", title: "Final exam", items: [item("test", course.finalExam)] }] : []),
    ];
  };

  return (
    <section id="intakes" className="mt-6">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-blue">Intakes</h2>
      <p className="mt-1 max-w-3xl text-sm text-brand-gray dark:text-white/60">
        Each intake is one run of this course, with its own dates, places and teacher. Learners see it as
        &quot;Session&quot; in French. Once there is one, classroom learners must join an open intake to pay, and follow
        its lesson and test dates. Self-paced learners don&apos;t need one.
      </p>

      <div className="mt-4 space-y-3">
        {[...intakes].reverse().map((i) => {
          const status = STATUS[intakeStatus(i, today)];
          const students = enrollments.filter((e) => e.intakeId === i.id).length;
          const teacher = users.find((u) => u.id === i.teacherId);
          return (
            <details key={i.id} className={CARD}>
              <summary className={SUMMARY}>
                <span className="font-medium text-brand-dark dark:text-white">{i.nameEn}</span>
                <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.className}`}>
                  {status.label}
                </span>
                <span className="text-sm text-brand-gray dark:text-white/60">
                  {formatShortDate(i.startDate, "en")} to {formatShortDate(i.endDate, "en")} · Places taken: {i.taken}
                  {i.maxPlaces !== null && ` of ${i.maxPlaces}`}
                  {students > i.taken && ` (+ ${students - i.taken} not paid yet)`} ·{" "}
                  {teacher ? teacher.name || teacher.email : "No teacher"}
                </span>
                <span className="ml-auto flex items-center gap-1 text-sm font-semibold text-brand-blue">
                  Edit <ChevronDown size={16} className="transition-transform group-open:rotate-180" aria-hidden="true" />
                </span>
              </summary>
              <div className="border-t border-black/5 p-4 dark:border-white/10">
                <IntakeForm courseId={course.id} intake={i} teachers={teachers} groups={groupsFor(i)} />
                <div className="mt-6 flex items-center gap-2 border-t border-black/5 pt-4 text-sm text-brand-gray dark:border-white/10 dark:text-white/60">
                  {students > 0 ? (
                    "To delete this intake, move its students to another one first."
                  ) : (
                    <>
                      <DeleteButton
                        action={deleteIntakeAction}
                        id={i.id}
                        confirmTitle="Delete this intake?"
                        confirmBody={`"${i.nameEn}" will be permanently removed. The course itself stays.`}
                      />
                      Delete this intake
                    </>
                  )}
                </div>
              </div>
            </details>
          );
        })}

        {/* The key closes and empties it once the new intake is in the list. */}
        <details key={`new-${intakes.map((i) => i.id).join()}`} className={CARD}>
          <summary className={`${SUMMARY} text-sm font-semibold text-brand-blue`}>
            <Plus size={16} aria-hidden="true" /> New intake
          </summary>
          <div className="border-t border-black/5 p-4 dark:border-white/10">
            <IntakeForm courseId={course.id} teachers={teachers} groups={groupsFor()} />
          </div>
        </details>
      </div>
      <p className="mt-3 text-xs text-brand-gray dark:text-white/60">
        A place is taken once the course is paid (straight away for free courses). Lessons and tests you add below appear
        in the intakes once the course is saved.
      </p>
    </section>
  );
}
