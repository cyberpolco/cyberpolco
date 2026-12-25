import Link from "next/link";
import { GraduationCap, Award, TrendingUp, PlayCircle, ChevronRight, Lock, Compass } from "lucide-react";
import { progressPercent } from "@/lib/academy/progress";
import { courseHasFee } from "@/lib/academy/pricing";
import { resumeTarget, lessonPath } from "@/lib/academy/resume";
import type { AcademyCourse, AcademyEnrollment } from "@/lib/db/academy";
import ProgressRing from "@/app/admin/academy/_components/learner/ProgressRing";
import ProfilePrompt from "@/app/admin/academy/_components/learner/ProfilePrompt";
import CourseCover from "@/app/admin/academy/_components/learner/CourseCover";
import { getIntakes } from "@/lib/db/intakes";
import { withIntakeDates } from "@/lib/academy/intakes";
import { getPortalI18n } from "@/lib/i18n/portal";

// The learner's home: a greeting, one big "pick up where you left off"
// card, quick stats and their courses. Paying, enrolling and lessons live on
// the My Courses pages.
export default async function AcademyViewerDashboard({
  enrollments,
  courses,
}: {
  enrollments: AcademyEnrollment[];
  courses: AcademyCourse[];
}) {
  const { locale, t } = await getPortalI18n();
  const firstName = enrollments[0]?.studentName.split(/\s+/)[0];

  if (enrollments.length === 0) {
    return (
      <div className="mx-auto max-w-3xl">
        <h1 className="text-2xl font-bold text-brand-dark dark:text-white">{t.home.welcome}</h1>
        <div className="mt-6 rounded-3xl border border-dashed border-black/15 p-8 text-center dark:border-white/15">
          <Compass className="mx-auto text-brand-blue" size={32} />
          <p className="mt-3 font-semibold text-brand-dark dark:text-white">{t.home.noCourses}</p>
          <Link
            href="/admin/academy/my-courses"
            className="mt-5 inline-flex min-h-11 items-center rounded-full bg-brand-blue px-6 text-sm font-semibold text-white"
          >
            {t.home.browseCourses}
          </Link>
        </div>
      </div>
    );
  }

  const now = new Date();
  const intakes = await getIntakes();
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const rows = enrollments.map((e) => {
    const ownCourse = courseById.get(e.courseId);
    const course = ownCourse && withIntakeDates(ownCourse, intakes.find((i) => i.id === e.intakeId));
    const locked = courseHasFee(course) && !e.feePaid;
    return {
      enrollment: e,
      course,
      percent: progressPercent(e, course),
      locked,
      resume: locked ? null : resumeTarget(e, course, now),
    };
  });

  // The course to feature: the furthest-along one that still has an open
  // lesson to do, so the main button always leads somewhere useful.
  const featured = rows
    .filter((r) => r.resume)
    .sort((a, b) => b.percent - a.percent)[0];

  const averageProgress = Math.round(rows.reduce((sum, r) => sum + r.percent, 0) / rows.length);
  const certificatesEarned = enrollments.filter((e) => e.certificateIssued).length;

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm text-brand-gray dark:text-white/60">{t.home.welcomeBack}</p>
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white sm:text-3xl">{firstName}</h1>

      <ProfilePrompt enrollments={enrollments} courses={courses} />

      {featured?.resume && (
        <Link
          href={lessonPath(featured.enrollment.id, featured.resume.moduleId, featured.resume.lessonId)}
          className="group mt-6 block overflow-hidden logo-surface rounded-3xl border-4 border-brand-dark-2 p-5 text-white shadow-lg shadow-brand-dark-2/20 transition-transform active:scale-[0.99] sm:p-6"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-yellow">
            {featured.resume.started ? t.home.continueLearning : t.home.startLearning}
          </p>
          <p className="mt-1 text-lg font-bold leading-snug">{featured.course?.[locale].title}</p>
          <p className="mt-0.5 line-clamp-1 text-sm text-white/80">
            {featured.resume.moduleTitle} · {featured.resume.lessonTitle}
          </p>
          <div className="mt-4 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-brand-yellow" style={{ width: `${featured.percent}%` }} />
            </div>
            <span className="text-sm font-semibold tabular-nums">{featured.percent}%</span>
          </div>
          <span className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-red px-5 text-sm font-semibold text-white">
            <PlayCircle size={18} /> {featured.resume.started ? t.home.resumeLesson : t.home.startFirstLesson}
          </span>
        </Link>
      )}

      <div className="mt-6 grid grid-cols-3 gap-3">
        <Stat tone="text-brand-blue" icon={<GraduationCap size={18} />} value={enrollments.length} label={t.home.statCourses} />
        <Stat tone="text-brand-red" icon={<TrendingUp size={18} />} value={`${averageProgress}%`} label={t.home.statAverage} />
        <Stat tone="text-brand-yellow" icon={<Award size={18} />} value={certificatesEarned} label={t.home.statCertificates} />
      </div>

      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-lg font-bold text-brand-dark dark:text-white">{t.home.yourCourses}</h2>
        <Link href="/admin/academy/my-courses" className="text-sm font-semibold text-brand-blue">
          {t.home.seeAll}
        </Link>
      </div>
      <ul className="mt-3 space-y-3">
        {rows.map(({ enrollment, course, percent, locked }) => (
          <li key={enrollment.id}>
            <Link
              href={`/admin/academy/my-courses/${enrollment.id}`}
              className="flex items-center gap-4 overflow-hidden rounded-2xl border border-black/5 bg-white p-3 pr-4 transition-shadow hover:shadow-md active:bg-black/[0.02] dark:border-white/10 dark:bg-brand-dark-2"
            >
              <CourseCover
                seed={enrollment.courseId}
                title={course?.[locale].title ?? ""}
                className="h-14 w-14 shrink-0 rounded-xl"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-brand-dark dark:text-white">
                  {course?.[locale].title ?? "—"}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-brand-gray dark:text-white/60">
                  {locked ? (
                    <>
                      <Lock size={11} className="text-brand-yellow" /> {t.home.paymentNeeded}
                    </>
                  ) : enrollment.certificateIssued ? (
                    <>
                      <Award size={11} className="text-status-good" /> {t.home.certificateEarned}
                    </>
                  ) : percent === 100 ? (
                    t.home.allDone
                  ) : percent > 0 ? (
                    t.home.inProgress
                  ) : (
                    t.common.notStarted
                  )}
                </p>
              </div>
              <ProgressRing percent={percent} size={44} stroke={5} />
              <ChevronRight size={18} className="hidden text-brand-gray/50 sm:block" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Stat({
  icon,
  tone,
  value,
  label,
}: {
  icon: React.ReactNode;
  tone: string;
  value: React.ReactNode;
  label: string;
}) {
  return (
    <div className="rounded-2xl border border-black/5 bg-white p-3 dark:border-white/10 dark:bg-brand-dark-2 sm:p-5">
      <span className={tone}>{icon}</span>
      <p className="mt-2 text-xl font-bold tabular-nums text-brand-dark dark:text-white sm:text-2xl">{value}</p>
      <p className="text-[11px] text-brand-gray dark:text-white/60 sm:text-sm">{label}</p>
    </div>
  );
}
