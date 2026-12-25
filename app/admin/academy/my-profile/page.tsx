import Link from "next/link";
import { leaveEndedSession, requireRole } from "@/lib/auth/rbac";
import { EMPTY_TEACHER_PROFILE } from "@/lib/academy/teacher-profile";
import { getAcademyCourses } from "@/lib/db/academy";
import { getCourseIdsTaughtBy } from "@/lib/db/course-teachers";
import { getTeacherProfile } from "@/lib/db/teacher-profiles";
import { getUserById } from "@/lib/db/users";
import { splitPhone } from "@/lib/validation/phone";
import TeacherProfileForm from "./TeacherProfileForm";

const cardClass = "rounded-2xl border border-black/5 bg-white p-6 dark:border-white/10 dark:bg-brand-dark-2";

export default async function MyTeacherProfilePage() {
  const session = await requireRole(["teacher"]);
  const [user, profile, taught, courses] = await Promise.all([
    getUserById(session.userId),
    getTeacherProfile(session.userId),
    getCourseIdsTaughtBy(session.userId),
    getAcademyCourses(),
  ]);
  if (!user) return leaveEndedSession();
  const titles = courses.filter((c) => taught.has(c.id)).map((c) => c.en.title);

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">My Profile</h1>
      <p className="mt-1 text-brand-gray dark:text-white/60">
        Your students see this on their own profile page. Only your name is required.
      </p>

      <div className={`mt-6 ${cardClass}`}>
        <TeacherProfileForm
          name={user.name ?? ""}
          phone={splitPhone(user.phone)}
          profile={profile ?? EMPTY_TEACHER_PROFILE}
        />
      </div>

      <section className={`mt-6 ${cardClass}`}>
        <h2 className="font-semibold text-brand-dark dark:text-white">Your account</h2>
        <dl className="mt-3 space-y-3 text-sm">
          <div>
            <dt className="text-brand-gray dark:text-white/60">Sign-in email (students don&apos;t see it)</dt>
            <dd className="break-words font-medium text-brand-dark dark:text-white">{user.email}</dd>
          </div>
          <div>
            <dt className="text-brand-gray dark:text-white/60">Courses you teach</dt>
            <dd className="font-medium text-brand-dark dark:text-white">{titles.join(", ") || "None yet"}</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-brand-gray dark:text-white/60">A super admin changes these two.</p>
        <Link
          href="/admin/forgot-password?tab=admin"
          className="mt-4 inline-block text-sm font-semibold text-brand-blue hover:underline"
        >
          Change my password by email
        </Link>
      </section>
    </div>
  );
}
