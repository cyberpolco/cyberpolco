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
import { ProfileHeader, ProfileRow, ProfileRows } from "@/app/admin/academy/_components/ProfileParts";
import MyNumbers from "@/app/admin/_components/MyNumbers";
import WhatsappCard from "@/app/admin/_components/WhatsappCard";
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

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">{t.profile.title}</h1>

      {enrollment ? (
        <>
          <ProfileHeader name={enrollment.studentName} line={t.profile.studentLine(enrollment.studentId)} />

          <ProfileRows className="mt-6">
            {user && <ProfileRow icon={<KeyRound size={16} />} label={t.profile.loginId} value={user.email} />}
            <ProfileRow icon={<IdCard size={16} />} label={t.profile.studentId} value={enrollment.studentId} />
            <ProfileRow icon={<User size={16} />} label={t.profile.name} value={enrollment.studentName} />
            <ProfileRow icon={<Mail size={16} />} label={t.profile.personalEmail} value={enrollment.email} />
            <ProfileRow icon={<Phone size={16} />} label={t.profile.phone} value={enrollment.phone} />
          </ProfileRows>
          {courseTeachers.length > 0 && (
            <section className="mt-6">
              <h2 className="px-1 text-sm font-semibold text-brand-dark dark:text-white">{t.profile.teacher}</h2>
              <ProfileRows className="mt-2">
                {courseTeachers.map((c) => (
                  <ProfileRow
                    key={c.enrollmentId}
                    icon={<GraduationCap size={16} />}
                    label={c.course[locale].title}
                    value={c.teacherName ?? t.profile.noTeacher}
                  />
                ))}
              </ProfileRows>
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

          <MyNumbers />
          {/* Side by side; the language card takes the row if WhatsApp isn't set up. */}
          <div className="flex flex-wrap gap-x-5 *:min-w-0 *:grow *:basis-96">
            <WhatsappCard />
            <div className="mt-5 rounded-2xl border border-black/5 bg-white p-5 dark:border-white/10 dark:bg-brand-dark-2">
              <p className="font-semibold text-brand-dark dark:text-white">{t.profile.language}</p>
              <p className="mb-3 mt-0.5 text-sm text-brand-gray dark:text-white/60">{t.profile.languageHint}</p>
              <LanguageToggle />
            </div>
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
