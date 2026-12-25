import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/rbac";
import { getAcademyCourseById, getAcademyEnrollmentById, getEnrollmentsByStudentId } from "@/lib/db/academy";
import { getLearnerProfile } from "@/lib/db/learner-profiles";
import { getPortalI18n } from "@/lib/i18n/portal";
import BackLink from "@/app/admin/_components/BackLink";
import EnrollProfileForm from "./EnrollProfileForm";

// Where selfEnrollAction sends a learner who picks a course that needs the
// learner-profile questions and hasn't answered them yet, and where
// ProfilePrompt sends a learner who is already enrolled in one.
export default async function EnrollProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ course?: string | string[]; intake?: string | string[] }>;
}) {
  const session = await getSession();
  if (session?.role !== "viewer" || session.viewerType !== "academy_student") redirect("/admin/dashboard");

  const { course: courseId, intake } = await searchParams;
  const [course, enrollment] = await Promise.all([
    typeof courseId === "string" ? getAcademyCourseById(courseId) : undefined,
    session.linkedId ? getAcademyEnrollmentById(session.linkedId) : undefined,
  ]);
  if (!course?.collectsLearnerProfile || !enrollment) redirect("/admin/academy/my-courses");

  const [profile, enrollments] = await Promise.all([
    getLearnerProfile(enrollment.studentId),
    getEnrollmentsByStudentId(enrollment.studentId),
  ]);
  if (profile) redirect("/admin/academy/profile");
  const isEnrolled = enrollments.some((e) => e.courseId === course.id);

  const { locale, t } = await getPortalI18n();
  return (
    <div className="mx-auto max-w-lg">
      <BackLink href="/admin/academy/my-courses" label={t.courses.title} />
      <h1 className="mt-4 text-2xl font-bold text-brand-dark dark:text-white">{course[locale].title}</h1>
      <p className="mt-1 text-sm text-brand-gray dark:text-white/60">{t.enrollProfile.intro}</p>
      <EnrollProfileForm
        courseId={course.id}
        intakeId={typeof intake === "string" ? intake : ""}
        locale={locale}
        text={{
          required: t.enrollProfile.required,
          invalid: t.enrollProfile.invalid,
          privacy: t.enrollProfile.privacy,
          privacyLink: t.enrollProfile.privacyLink,
          submit: isEnrolled ? t.enrollProfile.save : t.courses.enroll,
          submitting: isEnrolled ? t.common.saving : t.courses.enrolling,
        }}
      />
    </div>
  );
}
