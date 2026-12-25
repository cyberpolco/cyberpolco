import Link from "next/link";
import { Award, BookOpen, CalendarDays, Users, ClipboardList, GraduationCap, UserPlus } from "lucide-react";
import { getSubmissionsToGrade } from "@/lib/academy/teacher-access";
import { requireRole } from "@/lib/auth/rbac";
import { getOrCreateTeacherCode, getTeacherByCode } from "@/lib/db/teacher-links";
import { BASE_URL } from "@/lib/seo";
import TeacherLinkCard from "./_components/TeacherLinkCard";
import { getAcademyApplications } from "@/lib/db/academy-applications";

const sections = [
  {
    href: "/admin/academy/courses",
    label: "Courses",
    description: "Build courses with modules and lessons.",
    icon: BookOpen,
  },
  {
    href: "/admin/academy/intakes",
    label: "Intakes",
    description: "Run a course several times, each with its own dates, places and teacher.",
    icon: CalendarDays,
    superAdminOnly: true,
  },
  {
    href: "/admin/academy/students",
    label: "Students",
    description: "Enroll students, track progress, and issue certificates.",
    icon: Users,
  },
  {
    href: "/admin/academy/teachers",
    label: "Teachers",
    description: "Choose which courses each teacher can open.",
    icon: GraduationCap,
    superAdminOnly: true,
  },
  {
    href: "/admin/academy/applications",
    label: "Applications",
    description: "Online registrations — approve unpaid ones, resend login details, set the registration fee.",
    icon: UserPlus,
    superAdminOnly: true,
  },
  {
    href: "/admin/academy/grading",
    label: "Quiz Grading",
    description: "Read and score written quiz answers.",
    icon: ClipboardList,
  },
  {
    href: "/admin/academy/certificates",
    label: "Certificates",
    description: "Certificates issued, plus the company details and signatory printed on them.",
    icon: Award,
    superAdminOnly: true,
  },
];

// Teachers see these cards in the logo's colours, one each.
const TEACHER_ICON_CLASS: Record<string, string> = {
  "/admin/academy/courses": "bg-brand-blue text-white",
  "/admin/academy/students": "bg-brand-red text-white",
  "/admin/academy/grading": "bg-brand-yellow text-brand-black",
};

export default async function AcademyHubPage() {
  const session = await requireRole(["super_admin", "teacher"]);
  const isSuperAdmin = session.role === "super_admin";

  const [toGrade, applications] = await Promise.all([
    getSubmissionsToGrade(session),
    isSuperAdmin ? getAcademyApplications() : Promise.resolve([]),
  ]);
  const teacherCode = session.role === "teacher" ? await getOrCreateTeacherCode(session.userId) : undefined;
  // Learners see the teacher's name, so the link needs one to work.
  const linkWorks = teacherCode ? !!(await getTeacherByCode(teacherCode)) : false;
  const badgeCountByHref: Record<string, number> = {
    "/admin/academy/grading": toGrade.flatMap((s) => s.answers).filter((a) => a.reviewStatus === "pending").length,
    "/admin/academy/applications": applications.filter((a) => a.status === "payment_failed" || a.status === "paid")
      .length,
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Cyber PolCo Academy</h1>
      <p className="mt-1 text-brand-gray dark:text-white/60">Manage the structured course platform and enrollments.</p>

      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        {sections.filter((s) => isSuperAdmin || !s.superAdminOnly).map((s) => {
          const Icon = s.icon;
          const count = badgeCountByHref[s.href];
          return (
            <Link
              key={s.href}
              href={s.href}
              className="rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-6 transition-shadow hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                    (!isSuperAdmin && TEACHER_ICON_CLASS[s.href]) || "bg-brand-blue/10 text-brand-blue"
                  }`}
                >
                  <Icon size={22} />
                </div>
                {count > 0 && (
                  <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-red px-1.5 text-xs font-semibold text-white">
                    {count}
                  </span>
                )}
              </div>
              <h2 className="mt-4 text-lg font-semibold text-brand-dark dark:text-white">{s.label}</h2>
              <p className="mt-2 text-sm text-brand-gray dark:text-white/60">{s.description}</p>
            </Link>
          );
        })}
      </div>

      {teacherCode && linkWorks && (
        <TeacherLinkCard
          links={[
            { label: "French", url: `${BASE_URL}/fr/academy/register?teacher=${teacherCode}` },
            { label: "English", url: `${BASE_URL}/en/academy/register?teacher=${teacherCode}` },
          ]}
        />
      )}
      {teacherCode && !linkWorks && (
        <p className="mt-8 text-sm text-brand-gray dark:text-white/60">
          To get your registration link, ask a super admin to add your name to your account (Users).
        </p>
      )}
    </div>
  );
}
