import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CircleCheckBig, Lock, ChevronRight, FileText, Headphones, SquarePlay } from "lucide-react";
import { getSession } from "@/lib/auth/rbac";
import { requireOwnEnrollmentPage } from "@/lib/academy/access";
import { getCourseForEnrollment } from "@/lib/academy/enrollment-course";
import { handInExpired } from "@/lib/academy/hand-in";
import { getQuizSubmissionsForEnrollment } from "@/lib/db/academy";
import { getStartedQuizIds } from "@/lib/db/quiz-attempts";
import BackLink from "@/app/admin/_components/BackLink";
import QuizStatusCard from "@/app/admin/academy/_components/QuizStatusCard";
import { courseHasFee } from "@/lib/academy/pricing";
import { lessonAvailability } from "@/lib/academy/availability";
import { formatDateTime } from "@/lib/utils/date-format";
import { getPortalI18n } from "@/lib/i18n/portal";

export default async function ModuleDetailPage({
  params,
}: {
  params: Promise<{ enrollmentId: string; moduleId: string }>;
}) {
  const session = await getSession();
  const { enrollmentId, moduleId } = await params;
  const enrollment = await requireOwnEnrollmentPage(session, enrollmentId);

  const course = await getCourseForEnrollment(enrollment);
  if (!course) notFound();
  await handInExpired(enrollment.id);
  const [submissions, started] = await Promise.all([
    getQuizSubmissionsForEnrollment(enrollment.id, course),
    getStartedQuizIds(enrollment.id),
  ]);

  // Fee lock is enforced at the course level (my-courses/[enrollmentId]) —
  // re-check here too so a direct link can't bypass it.
  if (courseHasFee(course) && !enrollment.feePaid) redirect(`/admin/academy/my-courses/${enrollment.id}`);

  const moduleIndex = course.modules.findIndex((m) => m.id === moduleId);
  const courseModule = course.modules[moduleIndex];
  if (!courseModule) notFound();

  const { locale, t } = await getPortalI18n();
  const completed = new Set(enrollment.completedLessonIds);
  const now = new Date();
  const total = courseModule.lessons.length;
  const done = courseModule.lessons.filter((l) => completed.has(l.id)).length;
  // The first open lesson not yet done gets highlighted as "up next".
  const nextLessonId = courseModule.lessons.find(
    (l) => !completed.has(l.id) && lessonAvailability(enrollment, l, now).available
  )?.id;

  return (
    <div className="mx-auto max-w-6xl">
      <BackLink href={`/admin/academy/my-courses/${enrollment.id}`} label={course[locale].title} />

      <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-brand-blue">
        {t.module.moduleOf(moduleIndex + 1, course.modules.length)}
      </p>
      <h1 className="mt-1 text-2xl font-bold leading-snug text-brand-dark dark:text-white">{courseModule.title}</h1>
      <div className="mt-3 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
          <div
            className={`h-full rounded-full ${done === total && total > 0 ? "bg-status-good" : "bg-brand-blue"}`}
            style={{ width: `${total ? (done / total) * 100 : 0}%` }}
          />
        </div>
        <span className="text-sm tabular-nums text-brand-gray dark:text-white/60">
          {done}/{total}
        </span>
      </div>

      <ol className="mt-6 grid gap-3 *:min-w-0 lg:grid-cols-2 xl:grid-cols-3">
        {courseModule.lessons.map((l, i) => {
          const isDone = completed.has(l.id);
          const isNext = l.id === nextLessonId;
          const availability = lessonAvailability(enrollment, l, now);
          if (!availability.available) {
            return (
              <li
                key={l.id}
                className="flex min-h-16 items-center gap-3 rounded-2xl border border-dashed border-black/10 p-4 text-brand-gray dark:border-white/15 dark:text-white/50"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/5 dark:bg-white/10">
                  <Lock size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium leading-snug">{l.title}</span>
                  <span className="mt-0.5 block text-xs">
                    {availability.opensAt ? t.common.opens(formatDateTime(availability.opensAt)) : t.common.notAvailableYet}
                  </span>
                </span>
              </li>
            );
          }
          return (
            <li key={l.id}>
              <Link
                href={`/admin/academy/my-courses/${enrollment.id}/modules/${moduleId}/lessons/${l.id}`}
                className={`flex min-h-16 items-center gap-3 rounded-2xl border bg-white p-4 transition-shadow hover:shadow-md active:bg-black/[0.02] dark:bg-brand-dark-2 ${
                  isNext ? "border-brand-blue/40 ring-1 ring-brand-blue/20" : "border-black/5 dark:border-white/10"
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    isDone
                      ? "bg-status-good/15 text-status-good"
                      : isNext
                        ? "bg-brand-blue text-white"
                        : "bg-brand-blue/10 text-brand-blue"
                  }`}
                >
                  {isDone ? <CircleCheckBig size={18} /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium leading-snug text-brand-dark dark:text-white">{l.title}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-xs text-brand-gray dark:text-white/60">
                    {isDone ? (
                      t.module.completed
                    ) : isNext ? (
                      <span className="font-semibold text-brand-blue">{t.module.upNext}</span>
                    ) : (
                      t.module.notStarted
                    )}
                    {l.media?.some((m) => m.kind === "video") && (
                      <>
                        <span aria-hidden="true">·</span>
                        <SquarePlay size={11} /> {t.module.video}
                      </>
                    )}
                    {l.media?.some((m) => m.kind === "audio") && (
                      <>
                        <span aria-hidden="true">·</span>
                        <Headphones size={11} /> {t.module.audio}
                      </>
                    )}
                    {l.materialUrl && (
                      <>
                        <span aria-hidden="true">·</span>
                        <FileText size={11} /> {t.module.material}
                      </>
                    )}
                  </span>
                </span>
                <ChevronRight size={18} className="shrink-0 text-brand-gray/50" />
              </Link>
            </li>
          );
        })}
        {courseModule.lessons.length === 0 && (
          <li className="col-span-full rounded-2xl border border-dashed border-black/15 p-6 text-center text-sm text-brand-gray dark:border-white/15 dark:text-white/60">
            {t.module.noLessons}
          </li>
        )}
      </ol>

      <QuizStatusCard
        label={t.module.test}
        quiz={courseModule.test}
        submission={courseModule.test ? submissions.find((s) => s.quizId === courseModule.test?.id) : undefined}
        href={courseModule.test ? `/admin/academy/my-courses/${enrollment.id}/quiz/${courseModule.test.id}` : ""}
        started={!!courseModule.test && started.has(courseModule.test.id)}
      />
    </div>
  );
}
