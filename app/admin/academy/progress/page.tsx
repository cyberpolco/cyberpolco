import Link from "next/link";
import { redirect } from "next/navigation";
import { Award, ChevronRight } from "lucide-react";
import { getSession } from "@/lib/auth/rbac";
import { getAcademyEnrollmentById, getEnrollmentsByStudentId, getAcademyCourses } from "@/lib/db/academy";
import { progressPercent, totalLessons } from "@/lib/academy/progress";
import ProgressRing from "@/app/admin/academy/_components/learner/ProgressRing";
import { getPortalI18n } from "@/lib/i18n/portal";

export default async function ProgressReportPage() {
  const session = await getSession();
  if (session?.role !== "viewer" || session.viewerType !== "academy_student") redirect("/admin/dashboard");

  const linkedEnrollment = session.linkedId ? await getAcademyEnrollmentById(session.linkedId) : undefined;
  const [enrollments, courses] = await Promise.all([
    linkedEnrollment ? getEnrollmentsByStudentId(linkedEnrollment.studentId) : Promise.resolve([]),
    getAcademyCourses(),
  ]);
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const { locale, t } = await getPortalI18n();

  const rows = enrollments.map((e) => {
    const course = courseById.get(e.courseId);
    return { e, course, percent: progressPercent(e, course), total: totalLessons(course) };
  });
  const lessonsDone = rows.reduce((sum, r) => sum + r.e.completedLessonIds.length, 0);
  const lessonsTotal = rows.reduce((sum, r) => sum + r.total, 0);
  const overall = lessonsTotal ? Math.round((lessonsDone / lessonsTotal) * 100) : 0;

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">{t.progress.title}</h1>

      {rows.length > 0 && (
        <div className="mt-5 flex items-center gap-5 logo-surface rounded-3xl border-4 border-brand-dark-2 p-5 text-white">
          <div className="dark shrink-0">
            <ProgressRing percent={overall} size={72} stroke={7} />
          </div>
          <div>
            <p className="text-sm font-semibold text-brand-yellow">{t.progress.overall}</p>
            <p className="text-xl font-bold">
              {t.progress.lessonsOf(lessonsDone, lessonsTotal)}
            </p>
            <p className="text-sm text-white/80">
              {t.progress.across(rows.length)}
            </p>
          </div>
        </div>
      )}

      <ul className="mt-6 grid gap-3 *:min-w-0 sm:gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {rows.map(({ e, course, percent, total }) => (
          <li key={e.id}>
            <Link
              href={`/admin/academy/my-courses/${e.id}`}
              className="flex h-full items-center gap-4 rounded-2xl border border-black/5 bg-white p-4 transition-shadow hover:shadow-md active:bg-black/[0.02] dark:border-white/10 dark:bg-brand-dark-2"
            >
              <ProgressRing percent={percent} size={52} stroke={5} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug text-brand-dark dark:text-white">
                  {course?.[locale].title ?? "—"}
                </p>
                <p className="mt-0.5 text-xs text-brand-gray dark:text-white/60">
                  {t.progress.lessonsCompleted(e.completedLessonIds.length, total)}
                </p>
                {e.certificateIssued && (
                  <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-status-good/15 px-2.5 py-0.5 text-[11px] font-semibold text-status-good">
                    <Award size={11} /> {t.progress.certificateIssued}
                  </span>
                )}
              </div>
              <ChevronRight size={18} className="shrink-0 text-brand-gray/50" />
            </Link>
          </li>
        ))}
        {rows.length === 0 && (
          <li className="col-span-full rounded-2xl border border-dashed border-black/15 p-6 text-center text-sm text-brand-gray dark:border-white/15 dark:text-white/60">
            {t.progress.notEnrolled}
          </li>
        )}
      </ul>
    </div>
  );
}
