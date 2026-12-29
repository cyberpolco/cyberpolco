import Link from "next/link";
import { ChevronRight, FileQuestion } from "lucide-react";
import BackLink from "@/app/admin/_components/BackLink";
import CourseCover from "@/app/admin/academy/_components/learner/CourseCover";
import { courseViewPath, requireCourseView } from "@/lib/academy/course-view";
import { isQuizClosed } from "@/lib/academy/quiz";
import { formatDateTime } from "@/lib/utils/date-format";
import type { Quiz } from "@/lib/db/academy";

const rowClass =
  "flex min-h-16 items-center gap-3 rounded-2xl border border-black/5 bg-white p-4 transition-shadow hover:shadow-md dark:border-white/10 dark:bg-brand-dark-2";

export default async function CourseViewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const course = await requireCourseView(id);
  const path = courseViewPath(course.slug);
  const now = new Date();
  // Staff can open everything; this says what learners can't open yet.
  const opens = (at: string | null | undefined) =>
    at && new Date(at) > now ? `Opens for the class on ${formatDateTime(at)}` : null;

  const testRow = (label: string, quiz: Quiz) => (
    <Link href={`${path}/quiz/${quiz.id}`} className={rowClass}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-red/10 text-brand-red">
        <FileQuestion size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold uppercase tracking-wide text-brand-gray dark:text-white/50">{label}</span>
        <span className="block font-medium leading-snug text-brand-dark dark:text-white">{quiz.title}</span>
        <span className="mt-0.5 block text-xs text-brand-gray dark:text-white/60">
          {quiz.availableAt ? (opens(quiz.availableAt) ?? (isQuizClosed(quiz, now) ? "Closed to the class" : "Open to the class")) : "Not scheduled for the class yet"}
          {quiz.availableAt && quiz.closesAt && !isQuizClosed(quiz, now) && `, closes on ${formatDateTime(quiz.closesAt)}`}
        </span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-brand-gray/50" />
    </Link>
  );

  return (
    <div className="mx-auto max-w-6xl">
      <BackLink href="/admin/academy/courses" label="Back to Courses" />

      <section className="mt-4 overflow-hidden rounded-3xl border border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2">
        <CourseCover seed={course.id} title={course.en.title} className="h-20 sm:h-28" />
        <div className="p-5 sm:p-6">
          <h1 className="text-xl font-bold leading-snug text-brand-dark dark:text-white sm:text-2xl">{course.en.title}</h1>
          {course.en.description && (
            <p className="mt-3 text-sm leading-relaxed text-brand-gray dark:text-white/70">{course.en.description}</p>
          )}
          <p className="mt-4 rounded-2xl bg-brand-blue/10 px-4 py-3 text-sm text-brand-dark dark:text-white/80">
            You&apos;re viewing this course as a learner. Lessons and tests are open to you even before the class can
            open them, and nothing you do here is recorded.
          </p>
        </div>
      </section>

      {course.modules.map((m, i) => (
        <section key={m.id} className="mt-8">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-blue">
            Module {i + 1} of {course.modules.length}
          </p>
          <h2 className="mt-1 text-lg font-bold leading-snug text-brand-dark dark:text-white">{m.title}</h2>
          <ol className="mt-3 grid gap-3 *:min-w-0 *:*:h-full lg:grid-cols-2 xl:grid-cols-3">
            {m.lessons.map((l, n) => (
              <li key={l.id}>
                <Link href={`${path}/lessons/${l.id}`} className={rowClass}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-blue/10 text-sm font-bold text-brand-blue">
                    {n + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium leading-snug text-brand-dark dark:text-white">{l.title}</span>
                    {opens(l.availableAt) && (
                      <span className="mt-0.5 block text-xs text-brand-gray dark:text-white/60">{opens(l.availableAt)}</span>
                    )}
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-brand-gray/50" />
                </Link>
              </li>
            ))}
            {m.test && <li>{testRow("Module test", m.test)}</li>}
          </ol>
          {m.lessons.length === 0 && !m.test && (
            <p className="mt-3 text-sm text-brand-gray dark:text-white/60">Nothing in this module yet.</p>
          )}
        </section>
      ))}
      {course.modules.length === 0 && (
        <p className="mt-8 text-sm text-brand-gray dark:text-white/60">This course has no modules yet.</p>
      )}
      {course.finalExam && <div className="mt-8">{testRow("Final exam", course.finalExam)}</div>}
    </div>
  );
}
