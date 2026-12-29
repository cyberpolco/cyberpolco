import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock, Award, PlayCircle, ArrowRight, BookOpen, Layers } from "lucide-react";
import { getSession } from "@/lib/auth/rbac";
import { getAcademyEnrollmentById, getEnrollmentsByStudentId, getAcademyCourses } from "@/lib/db/academy";
import { progressPercent, totalLessons } from "@/lib/academy/progress";
import { courseHasFee, offeredLearningModes } from "@/lib/academy/pricing";
import { formatUsdCents } from "@/lib/content/money";
import { getIntakes } from "@/lib/db/intakes";
import { intakeName, intakeQuestion, NO_INTAKE, courseForLearner } from "@/lib/academy/intakes";
import { formatShortDate, todayIso } from "@/lib/starlink/billing";
import { getPortalI18n } from "@/lib/i18n/portal";
import { resumeTarget, lessonPath } from "@/lib/academy/resume";
import { selfEnrollAction } from "@/lib/actions/academy";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import WhatsappCard from "@/app/admin/_components/WhatsappCard";
import ProgressRing from "@/app/admin/academy/_components/learner/ProgressRing";
import ProfilePrompt from "@/app/admin/academy/_components/learner/ProfilePrompt";
import CourseCover from "@/app/admin/academy/_components/learner/CourseCover";

export default async function MyCoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ intake?: string | string[] }>;
}) {
  const session = await getSession();
  if (session?.role !== "viewer" || session.viewerType !== "academy_student") redirect("/admin/dashboard");

  const linkedEnrollment = session.linkedId ? await getAcademyEnrollmentById(session.linkedId) : undefined;
  const [enrollments, courses, intakes] = await Promise.all([
    linkedEnrollment ? getEnrollmentsByStudentId(linkedEnrollment.studentId) : Promise.resolve([]),
    getAcademyCourses(),
    getIntakes(),
  ]);
  const intakeRefused = (await searchParams).intake === "unavailable";

  const { locale, t } = await getPortalI18n();
  const now = new Date();
  const today = todayIso(now);
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const enrolledCourseIds = new Set(enrollments.map((e) => e.courseId));
  const availableCourses = courses.filter((c) => !enrolledCourseIds.has(c.id));

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">{t.courses.title}</h1>
      <p className="mt-1 text-sm text-brand-gray dark:text-white/60">
        {enrollments.length === 0 ? t.courses.pickToStart : t.courses.count(enrollments.length)}
      </p>

      {intakeRefused && (
        <p role="alert" className="mt-4 rounded-xl bg-status-warning/15 p-4 text-sm text-brand-dark dark:text-white">
          {t.intakes.unavailable}
        </p>
      )}

      <ProfilePrompt enrollments={enrollments} courses={courses} />
      <WhatsappCard onlyIfUnanswered />

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {enrollments.map((enrollment) => {
          const ownCourse = courseById.get(enrollment.courseId);
          const course =
            ownCourse && courseForLearner(ownCourse, intakes.find((i) => i.id === enrollment.intakeId), enrollment);
          const percent = progressPercent(enrollment, course);
          const locked = courseHasFee(course) && !enrollment.feePaid;
          const resume = locked ? null : resumeTarget(enrollment, course, now);
          const coursePath = `/admin/academy/my-courses/${enrollment.id}`;

          return (
            <article
              key={enrollment.id}
              className="flex flex-col overflow-hidden rounded-3xl border border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2"
            >
              <Link href={coursePath} className="block">
                <CourseCover seed={enrollment.courseId} title={course?.[locale].title ?? ""} className="h-24">
                  <div className="absolute left-4 top-4 flex flex-wrap gap-1.5">
                    {locked && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-brand-dark">
                        <Lock size={11} className="text-brand-yellow" /> {t.courses.paymentNeeded}
                      </span>
                    )}
                    {enrollment.certificateIssued && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-brand-dark">
                        <Award size={11} className="text-status-good" /> {t.courses.certificate}
                      </span>
                    )}
                  </div>
                </CourseCover>
              </Link>

              <div className="flex flex-1 flex-col p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <Link href={coursePath} className="min-w-0 flex-1">
                    <h2 className="font-semibold leading-snug text-brand-dark dark:text-white">
                      {course?.[locale].title ?? "—"}
                    </h2>
                    <p className="mt-1 flex items-center gap-3 text-xs text-brand-gray dark:text-white/60">
                      <span className="inline-flex items-center gap-1">
                        <Layers size={12} /> {t.courses.modules(course?.modules.length ?? 0)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <BookOpen size={12} /> {t.courses.lessonsDone(enrollment.completedLessonIds.length, totalLessons(course))}
                      </span>
                    </p>
                  </Link>
                  <ProgressRing percent={percent} size={48} stroke={5} />
                </div>

                <div className="mt-auto pt-4">
                  {locked ? (
                    <Link
                      href={coursePath}
                      className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-brand-yellow px-5 text-sm font-semibold text-brand-black"
                    >
                      {t.courses.payToUnlock} <ArrowRight size={16} />
                    </Link>
                  ) : resume ? (
                    <Link
                      href={lessonPath(enrollment.id, resume.moduleId, resume.lessonId)}
                      className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-brand-blue px-5 text-sm font-semibold text-white"
                    >
                      <PlayCircle size={18} /> {resume.started ? t.courses.continue : t.courses.startCourse}
                    </Link>
                  ) : (
                    <Link
                      href={coursePath}
                      className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-black/10 px-5 text-sm font-semibold text-brand-dark dark:border-white/15 dark:text-white"
                    >
                      {t.courses.viewCourse} <ArrowRight size={16} />
                    </Link>
                  )}
                </div>
              </div>
            </article>
          );
        })}
        {enrollments.length === 0 && (
          <p className="rounded-3xl border border-dashed border-black/15 p-6 text-center text-sm text-brand-gray dark:border-white/15 dark:text-white/60 sm:col-span-full">
            {t.courses.notEnrolled}
          </p>
        )}
      </div>

      {availableCourses.length > 0 && (
        <>
          <h2 className="mt-10 text-lg font-bold text-brand-dark dark:text-white">{t.courses.explore}</h2>
          <div className="mt-3 grid gap-3 *:min-w-0 sm:gap-4 lg:grid-cols-2">
            {availableCourses.map((course) => {
              const question = intakeQuestion(course, intakes, today);
              const closed = !!question && question.options.length === 0 && !question.selfPaced;
              return (
              <div
                key={course.id}
                className="flex gap-4 rounded-2xl border border-black/5 bg-white p-4 dark:border-white/10 dark:bg-brand-dark-2"
              >
                <CourseCover seed={course.id} title={course[locale].title} className="h-16 w-16 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold leading-snug text-brand-dark dark:text-white">{course[locale].title}</h3>
                  {course[locale].description && (
                    <p className="mt-1 line-clamp-2 text-sm text-brand-gray dark:text-white/60">
                      {course[locale].description}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-brand-gray dark:text-white/60">
                      {courseHasFee(course)
                        ? offeredLearningModes(course)
                            .map(({ mode, feeCents }) => `${t.modes.short[mode]} ${formatUsdCents(feeCents)}`)
                            .join(" · ")
                        : t.common.free}
                    </span>
                    {closed ? (
                      <span className="text-xs text-brand-gray dark:text-white/60">{t.intakes.noneOpen}</span>
                    ) : (
                      <form action={selfEnrollAction} className="flex min-w-0 flex-wrap items-center gap-2">
                        <input type="hidden" name="courseId" value={course.id} />
                        {question && (
                          <select
                            name="intakeId"
                            aria-label={t.intakes.label}
                            defaultValue=""
                            required
                            className="min-w-0 max-w-full rounded-full border border-black/10 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-brand-dark-2 dark:text-white"
                          >
                            <option value="" disabled>
                              {t.intakes.choose}
                            </option>
                            {question.options.map((i) => (
                              <option key={i.id} value={i.id}>
                                {intakeName(i, locale)} (
                                {t.intakes.dates(formatShortDate(i.startDate, locale), formatShortDate(i.endDate, locale))})
                              </option>
                            ))}
                            {question.selfPaced && <option value={NO_INTAKE}>{t.intakes.selfPaced}</option>}
                          </select>
                        )}
                        <SubmitButton variant="subtle" pendingLabel={t.courses.enrolling}>
                          {t.courses.enroll}
                        </SubmitButton>
                      </form>
                    )}
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
