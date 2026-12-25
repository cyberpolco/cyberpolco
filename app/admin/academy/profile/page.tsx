import { redirect } from "next/navigation";
import { GraduationCap, IdCard, Mail, Phone, User, KeyRound } from "lucide-react";
import { getSession } from "@/lib/auth/rbac";
import { getAcademyCourseById, getAcademyCourses, getAcademyEnrollmentById, getEnrollmentsByStudentId } from "@/lib/db/academy";
import { possibleTeachers } from "@/lib/certificates/teacher";
import { getLearnerProfile } from "@/lib/db/learner-profiles";
import { getTeacherProfile } from "@/lib/db/teacher-profiles";
import type { TeacherProfile } from "@/lib/academy/teacher-profile";
import TeacherAbout from "@/app/admin/academy/_components/TeacherAbout";
import { getUserById } from "@/lib/db/users";
import { getPortalI18n } from "@/lib/i18n/portal";
import { describeAnswers } from "@/lib/academy/registration-questions";
import AnswersList from "@/app/admin/academy/_components/AnswersList";
import LanguageToggle from "@/app/admin/_components/LanguageToggle";

export default async function MyInformationPage() {
  const session = await getSession();
  if (session?.role !== "viewer" || session.viewerType !== "academy_student") redirect("/admin/dashboard");

  const [enrollment, user] = await Promise.all([
    session.linkedId ? getAcademyEnrollmentById(session.linkedId) : Promise.resolve(undefined),
    getUserById(session.userId),
  ]);
  const { locale, t } = await getPortalI18n();
  const [profile, courseTeachers, courses] = enrollment
    ? await Promise.all([
        getLearnerProfile(enrollment.studentId),
        getCourseTeachers(enrollment.studentId),
        getAcademyCourses(),
      ])
    : [undefined, [], []];
  // Once each, however many courses they teach this student.
  const aboutTeachers = [...new Map(courseTeachers.flatMap((c) => (c.about ? [[c.about.id, c.about]] : []))).values()];
  const answers = describeAnswers(profile ?? {}, locale, "learner");
  const initials = (enrollment?.studentName ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">{t.profile.title}</h1>

      {enrollment ? (
        <>
          <div className="mt-5 flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-blue text-xl font-bold text-white">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold text-brand-dark dark:text-white">{enrollment.studentName}</p>
              <p className="text-sm text-brand-gray dark:text-white/60">{t.profile.studentLine(enrollment.studentId)}</p>
            </div>
          </div>

          <dl className="mt-6 divide-y divide-black/5 overflow-hidden rounded-2xl border border-black/5 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-brand-dark-2">
            {user && <Row icon={<KeyRound size={16} />} label={t.profile.loginId} value={user.email} />}
            <Row icon={<IdCard size={16} />} label={t.profile.studentId} value={enrollment.studentId} />
            <Row icon={<User size={16} />} label={t.profile.name} value={enrollment.studentName} />
            <Row icon={<Mail size={16} />} label={t.profile.personalEmail} value={enrollment.email} />
            <Row icon={<Phone size={16} />} label={t.profile.phone} value={enrollment.phone} />
          </dl>
          {courseTeachers.length > 0 && (
            <section className="mt-6">
              <h2 className="px-1 text-sm font-semibold text-brand-dark dark:text-white">{t.profile.teacher}</h2>
              <dl className="mt-2 divide-y divide-black/5 overflow-hidden rounded-2xl border border-black/5 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-brand-dark-2">
                {courseTeachers.map((c) => (
                  <Row
                    key={c.enrollmentId}
                    icon={<GraduationCap size={16} />}
                    label={c.course[locale].title}
                    value={c.teacherName ?? t.profile.noTeacher}
                  />
                ))}
              </dl>
              {aboutTeachers.map((teacher) => (
                <div
                  key={teacher.id}
                  className="mt-3 rounded-2xl border border-black/5 bg-white p-4 dark:border-white/10 dark:bg-brand-dark-2"
                >
                  <p className="font-semibold text-brand-dark dark:text-white">{teacher.name}</p>
                  <TeacherAbout profile={teacher.profile} courses={courses} phone={teacher.phone} locale={locale} />
                </div>
              ))}
            </section>
          )}
          {answers.length > 0 && (
            <div className="mt-6 rounded-2xl border border-black/5 bg-white p-4 dark:border-white/10 dark:bg-brand-dark-2">
              <p className="text-sm font-semibold text-brand-dark dark:text-white">{t.profile.answers}</p>
              <AnswersList answers={answers} />
            </div>
          )}
          <p className="mt-2 px-1 text-xs text-brand-gray dark:text-white/60">
            {t.profile.contactAdmin}
          </p>

          <div className="mt-6 rounded-2xl border border-black/5 bg-white p-4 dark:border-white/10 dark:bg-brand-dark-2">
            <p className="text-sm font-semibold text-brand-dark dark:text-white">{t.profile.language}</p>
            <p className="mb-3 mt-0.5 text-xs text-brand-gray dark:text-white/60">{t.profile.languageHint}</p>
            <LanguageToggle />
          </div>
        </>
      ) : (
        <p className="mt-6 rounded-2xl border border-dashed border-black/15 p-6 text-sm text-brand-gray dark:border-white/15 dark:text-white/60">
          {t.profile.notLinked}
        </p>
      )}
    </div>
  );
}

// Each course can have its own teacher. Students see their name and what they
// wrote on "My Profile", never the account's email: it's the one they sign in
// with.
async function getCourseTeachers(studentId: string) {
  const enrollments = await getEnrollmentsByStudentId(studentId);
  const rows = await Promise.all(
    enrollments.map(async (e) => {
      const [course, teacher] = await Promise.all([
        getAcademyCourseById(e.courseId),
        e.teacherId ? getUserById(e.teacherId) : undefined,
      ]);
      const teacherName = teacher && possibleTeachers([teacher])[0]?.name;
      const profile = teacherName ? await getTeacherProfile(teacher.id) : undefined;
      const about =
        teacherName && profile && hasContent(profile)
          ? { id: teacher.id, name: teacherName, profile, phone: profile.sharePhone ? teacher.phone : null }
          : undefined;
      return course ? [{ enrollmentId: e.id, course, teacherName, about }] : [];
    })
  );
  return rows.flat();
}

const hasContent = (p: TeacherProfile) =>
  Boolean(p.teaches.length || p.qualifications || p.bio || Object.keys(p.availableHours).length || p.languages.length || p.sharePhone);

// Label above value, so long emails wrap instead of overflowing on phones.
function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <span className="mt-0.5 text-brand-blue">{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs text-brand-gray dark:text-white/60">{label}</dt>
        <dd className="break-words font-medium text-brand-dark dark:text-white">{value}</dd>
      </div>
    </div>
  );
}
