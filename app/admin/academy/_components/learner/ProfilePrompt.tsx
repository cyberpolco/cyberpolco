import Link from "next/link";
import { ChevronRight, UserRoundPen } from "lucide-react";
import { getLearnerProfile } from "@/lib/db/learner-profiles";
import { getPortalI18n } from "@/lib/i18n/portal";
import type { AcademyCourse, AcademyEnrollment } from "@/lib/db/academy";

// For learners who joined a course before it asked the learner-profile
// questions, or were enrolled by staff. Gone once they've answered.
export default async function ProfilePrompt({
  enrollments,
  courses,
}: {
  enrollments: AcademyEnrollment[];
  courses: AcademyCourse[];
}) {
  const enrolledIds = new Set(enrollments.map((e) => e.courseId));
  const course = courses.find((c) => c.collectsLearnerProfile && enrolledIds.has(c.id));
  if (!course || (await getLearnerProfile(enrollments[0].studentId))) return null;

  const { locale, t } = await getPortalI18n();
  return (
    <Link
      href={`/admin/academy/my-courses/enroll?course=${encodeURIComponent(course.id)}`}
      className="mt-5 flex items-center gap-4 rounded-2xl border border-brand-blue/30 bg-brand-blue/10 p-4"
    >
      <UserRoundPen size={22} className="shrink-0 text-brand-blue" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-brand-dark dark:text-white">{t.enrollProfile.promptTitle}</span>
        <span className="mt-0.5 block text-sm text-brand-gray dark:text-white/70">
          {t.enrollProfile.promptBody(course[locale].title)}
        </span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-brand-blue" />
    </Link>
  );
}
