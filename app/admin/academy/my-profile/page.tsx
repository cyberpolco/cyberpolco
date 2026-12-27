import Link from "next/link";
import { BookOpen, KeyRound } from "lucide-react";
import { leaveEndedSession, requireRole } from "@/lib/auth/rbac";
import { EMPTY_TEACHER_PROFILE } from "@/lib/academy/teacher-profile";
import { getAcademyCourses } from "@/lib/db/academy";
import { getCourseIdsTaughtBy } from "@/lib/db/course-teachers";
import { getTeacherProfile } from "@/lib/db/teacher-profiles";
import { getUserById } from "@/lib/db/users";
import { ProfileHeader, ProfileRow, ProfileRows } from "@/app/admin/academy/_components/ProfileParts";
import MyNumbers from "@/app/admin/_components/MyNumbers";
import WhatsappCard from "@/app/admin/_components/WhatsappCard";
import TeacherProfileForm from "./TeacherProfileForm";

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
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">My Profile</h1>
      <ProfileHeader name={user.name || user.email} line="Teacher · Cyber PolCo Academy" />

      <ProfileRows className="mt-6">
        <ProfileRow icon={<KeyRound size={16} />} label="Sign-in email (students don't see it)" value={user.email} />
        <ProfileRow
          icon={<BookOpen size={16} />}
          label="Courses you can open here"
          value={titles.join(", ") || "None yet"}
        />
      </ProfileRows>
      <p className="mt-2 px-1 text-xs text-brand-gray dark:text-white/60">
        A super admin changes these two.{" "}
        <Link href="/admin/forgot-password?tab=admin" className="font-semibold text-brand-blue hover:underline">
          Change my password by email
        </Link>
      </p>
      <MyNumbers />
      <WhatsappCard />

      <h2 className="mt-8 px-1 text-lg font-semibold text-brand-dark dark:text-white">What your students see</h2>
      <p className="mt-1 px-1 text-sm text-brand-gray dark:text-white/60">
        Your name and at least one course are required. You can change your name, phone and qualifications once each;
        after that, ask an admin.
      </p>
      <TeacherProfileForm
        details={{ name: user.name, phone: user.phone }}
        profile={profile ?? EMPTY_TEACHER_PROFILE}
        courses={courses.map((c) => ({ id: c.id, title: c.en.title }))}
      />
    </div>
  );
}
