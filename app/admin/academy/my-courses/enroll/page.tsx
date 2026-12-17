import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/rbac";
import { getAcademyCourseById, getAcademyEnrollmentById } from "@/lib/db/academy";
import { getPortalI18n } from "@/lib/i18n/portal";
import BackLink from "@/app/admin/_components/BackLink";
import EnrollProfileForm from "./EnrollProfileForm";

// Where selfEnrollAction sends a learner who picks a course that needs the
// learner-profile questions and hasn't answered them yet.
export default async function EnrollProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ course?: string | string[] }>;
}) {
  const session = await getSession();
  if (session?.role !== "viewer" || session.viewerType !== "academy_student") redirect("/admin/dashboard");

  const { course: courseId } = await searchParams;
  const [course, enrollment] = await Promise.all([
    typeof courseId === "string" ? getAcademyCourseById(courseId) : undefined,
    session.linkedId ? getAcademyEnrollmentById(session.linkedId) : undefined,
  ]);
  if (!course?.collectsLearnerProfile || !enrollment) redirect("/admin/academy/my-courses");

  const { locale, t } = await getPortalI18n();
  return (
    <div className="mx-auto max-w-lg">
      <BackLink href="/admin/academy/my-courses" label={t.courses.title} />
      <h1 className="mt-4 text-2xl font-bold text-brand-dark dark:text-white">{course[locale].title}</h1>
      <p className="mt-1 text-sm text-brand-gray dark:text-white/60">{t.enrollProfile.intro}</p>
      <EnrollProfileForm
        courseId={course.id}
        locale={locale}
        text={{
          ...t.enrollProfile,
          submit: t.courses.enroll,
          submitting: t.courses.enrolling,
        }}
      />
    </div>
  );
}
