import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft, ArrowRight, CircleCheckBig, RotateCcw, X } from "lucide-react";
import { getSession } from "@/lib/auth/rbac";
import { requireOwnEnrollmentPage } from "@/lib/academy/access";
import { getCourseForEnrollment } from "@/lib/academy/enrollment-course";
import { nextStepAfterLesson, type NextStep } from "@/lib/academy/sequence";
import { updateOwnProgressAction } from "@/lib/actions/academy";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import LessonMaterialViewer from "@/app/admin/academy/_components/LessonMaterialViewer";
import LessonMediaList from "@/app/admin/academy/_components/LessonMediaList";
import { courseHasFee } from "@/lib/academy/pricing";
import { lessonAvailability } from "@/lib/academy/availability";
import { lessonPath } from "@/lib/academy/resume";
import { stepLabel } from "@/lib/academy/step-label";
import { getPortalI18n } from "@/lib/i18n/portal";

export default async function LessonDetailPage({
  params,
}: {
  params: Promise<{ enrollmentId: string; moduleId: string; lessonId: string }>;
}) {
  const session = await getSession();
  const { enrollmentId, moduleId, lessonId } = await params;
  const enrollment = await requireOwnEnrollmentPage(session, enrollmentId);

  const course = await getCourseForEnrollment(enrollment);
  if (!course) notFound();

  // Fee lock is enforced at the course level (my-courses/[enrollmentId]) —
  // re-check here too so a direct link can't bypass it.
  if (courseHasFee(course) && !enrollment.feePaid) redirect(`/admin/academy/my-courses/${enrollment.id}`);

  const courseModule = course.modules.find((m) => m.id === moduleId);
  if (!courseModule) notFound();

  const lessonIndex = courseModule.lessons.findIndex((l) => l.id === lessonId);
  const lesson = courseModule.lessons[lessonIndex];
  if (!lesson) notFound();
  // Same direct-link guard as the fee lock above — the module page only
  // links to lessons that are available.
  if (!lessonAvailability(enrollment, lesson, new Date()).available) redirect(modulePathFor(enrollment.id, moduleId));

  const { t } = await getPortalI18n();
  const isDone = enrollment.completedLessonIds.includes(lesson.id);
  const modulePath = modulePathFor(enrollment.id, moduleId);
  const thisPath = lessonPath(enrollment.id, moduleId, lesson.id);
  const next = nextStepAfterLesson(course, moduleId, lesson.id);
  const nextHref = stepHref(next, enrollment.id) ?? `/admin/academy/my-courses/${enrollment.id}`;

  // Previous lesson in course order (may be in the previous module).
  const flat = course.modules.flatMap((m) => m.lessons.map((l) => ({ moduleId: m.id, lessonId: l.id })));
  const flatIndex = flat.findIndex((x) => x.lessonId === lesson.id);
  const prev = flatIndex > 0 ? flat[flatIndex - 1] : null;

  return (
    // Wider on desktop when there's a document to read.
    <div
      key={lesson.id}
      className={`fb-lesson-slide-in mx-auto max-w-3xl pb-24 md:pb-0 ${lesson.materialUrl ? "lg:max-w-6xl" : ""}`}
    >
      {/* Compact top bar: close back to the module, and where you are. */}
      <div className="flex items-center gap-3">
        <Link
          href={modulePath}
          aria-label={t.lesson.backTo(courseModule.title)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/10 text-brand-dark hover:bg-black/5 dark:border-white/15 dark:text-white dark:hover:bg-white/10"
        >
          <X size={18} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-brand-gray dark:text-white/60">{courseModule.title}</p>
          <div className="mt-1 flex gap-1" aria-label={t.lesson.lessonOf(lessonIndex + 1, courseModule.lessons.length)}>
            {courseModule.lessons.map((l, i) => (
              <span
                key={l.id}
                className={`h-1.5 flex-1 rounded-full ${
                  i === lessonIndex
                    ? "bg-brand-blue"
                    : enrollment.completedLessonIds.includes(l.id)
                      ? "bg-brand-blue/40"
                      : "bg-black/10 dark:bg-white/15"
                }`}
              />
            ))}
          </div>
        </div>
        <span className="shrink-0 text-xs tabular-nums text-brand-gray dark:text-white/60">
          {lessonIndex + 1}/{courseModule.lessons.length}
        </span>
      </div>

      <h1 className="mt-6 text-2xl font-bold leading-snug text-brand-dark dark:text-white">{lesson.title}</h1>
      {isDone && (
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-status-good/15 px-3 py-1 text-xs font-semibold text-status-good">
          <CircleCheckBig size={13} /> {t.lesson.completed}
        </p>
      )}
      {lesson.description && (
        <p className="mt-3 max-w-3xl whitespace-pre-line leading-relaxed text-brand-gray dark:text-white/70">{lesson.description}</p>
      )}

      <LessonMediaList media={lesson.media} />

      {lesson.materialUrl && (
        <div className="-mx-4 mt-6 border-y border-black/5 bg-white p-3 dark:border-white/10 dark:bg-brand-dark-2 sm:mx-0 sm:rounded-2xl sm:border sm:p-5">
          <LessonMaterialViewer materialUrl={lesson.materialUrl} materialFileName={lesson.materialFileName} />
        </div>
      )}

      {/* Action bar: fixed above the tab bar on phones, inline on desktop. */}
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-black/5 bg-white/95 px-4 py-3 backdrop-blur dark:border-white/10 dark:bg-brand-dark/95 md:static md:mt-8 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none md:dark:bg-transparent">
        <div className="mx-auto flex max-w-3xl items-center gap-2">
          {prev ? (
            <Link
              href={lessonPath(enrollment.id, prev.moduleId, prev.lessonId)}
              aria-label={t.lesson.previous}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-black/10 text-brand-dark hover:bg-black/5 dark:border-white/15 dark:text-white dark:hover:bg-white/10"
            >
              <ChevronLeft size={20} />
            </Link>
          ) : (
            <span className="w-11 shrink-0" />
          )}

          {isDone ? (
            <>
              <form action={updateOwnProgressAction}>
                <input type="hidden" name="enrollmentId" value={enrollment.id} />
                <input type="hidden" name="lessonId" value={lesson.id} />
                <input type="hidden" name="completed" value="false" />
                <input type="hidden" name="redirectTo" value={thisPath} />
                <button
                  type="submit"
                  aria-label={t.lesson.markIncomplete}
                  title={t.lesson.markIncomplete}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-black/10 text-brand-gray hover:bg-black/5 dark:border-white/15 dark:text-white/60 dark:hover:bg-white/10"
                >
                  <RotateCcw size={16} />
                </button>
              </form>
              <Link
                href={nextHref}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-brand-blue px-5 text-sm font-semibold text-white"
              >
                <span className="truncate">{next.type === "none" ? t.lesson.backToCourse : stepLabel(next, course, moduleId, t)}</span>
                <ArrowRight size={16} className="shrink-0" />
              </Link>
            </>
          ) : (
            <form action={updateOwnProgressAction} className="flex-1">
              <input type="hidden" name="enrollmentId" value={enrollment.id} />
              <input type="hidden" name="lessonId" value={lesson.id} />
              <input type="hidden" name="completed" value="true" />
              <input type="hidden" name="redirectTo" value={nextHref} />
              <SubmitButton pendingLabel={t.common.saving} className="min-h-11 w-full bg-brand-blue! py-0!">
                {next.type === "none" ? t.lesson.complete : t.lesson.completeAndContinue}
              </SubmitButton>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function modulePathFor(enrollmentId: string, moduleId: string): string {
  return `/admin/academy/my-courses/${enrollmentId}/modules/${moduleId}`;
}

function stepHref(step: NextStep, enrollmentId: string): string | null {
  if (step.type === "none") return null;
  return step.type === "lesson"
    ? lessonPath(enrollmentId, step.moduleId, step.lessonId)
    : `/admin/academy/my-courses/${enrollmentId}/quiz/${step.quizId}`;
}
