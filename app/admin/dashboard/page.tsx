import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Newspaper, Briefcase, FileText, Eye, Share2, GraduationCap, Users, UserCheck, Award, SatelliteDish,
  Wallet, CalendarDays, Clock, AlertTriangle, TrendingUp, BookOpen, Mail,
} from "lucide-react";
import { getArticles, topArticlesByViews } from "@/lib/db/articles";
import { getConfirmedSubscribers } from "@/lib/db/article-subscribers";
import { getJobs, getEffectiveJobStatus } from "@/lib/db/jobs";
import { getApplications } from "@/lib/db/applications";
import { getStarlinkClientById, getStarlinkStats } from "@/lib/db/starlink";
import { getAcademyEnrollmentById, getEnrollmentsByStudentId, getAcademyCourses, getAcademyStats } from "@/lib/db/academy";
import { getUsersStats } from "@/lib/db/users";
import { getPaymentsStats } from "@/lib/db/payments";
import { getOpenProblems } from "@/lib/db/problems";
import { getSession, leaveEndedSession } from "@/lib/auth/rbac";
import { ROLE_LABELS } from "@/lib/auth/roles";
import OpenProblems from "./_components/OpenProblems";
import RankedBarList from "./_components/RankedBarList";
import StarlinkViewerDashboard from "./_components/StarlinkViewerDashboard";
import AcademyViewerDashboard from "./_components/AcademyViewerDashboard";
import StatTile from "./_components/StatTile";
import TrendChart from "./_components/TrendChart";

function formatDollars(value: number): string {
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// One group per area: a row of headline numbers, and at most one chart or
// list underneath. Detailed breakdowns live on each section's own page.
function Section({
  title,
  icon: Icon,
  href,
  linkLabel,
  children,
}: {
  title: string;
  icon: LucideIcon;
  href: string;
  linkLabel: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-10">
      <div className="flex items-center justify-between gap-4">
        <h2 className="flex items-center gap-2 text-lg font-bold text-brand-dark dark:text-white">
          <Icon size={20} className="text-brand-blue" /> {title}
        </h2>
        <Link href={href} className="text-sm font-medium text-brand-blue">
          {linkLabel} →
        </Link>
      </div>
      <div className="mt-4 space-y-5">{children}</div>
    </section>
  );
}

function TileRow({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{children}</div>;
}

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) return leaveEndedSession();
  const role = session.role;

  if (role === "viewer" && session?.viewerType === "starlink_client") {
    const client = session.linkedId ? await getStarlinkClientById(session.linkedId) : undefined;
    return <StarlinkViewerDashboard client={client} />;
  }

  if (role === "viewer" && session?.viewerType === "academy_student") {
    const linkedEnrollment = session.linkedId ? await getAcademyEnrollmentById(session.linkedId) : undefined;
    const [enrollments, courses] = await Promise.all([
      linkedEnrollment ? getEnrollmentsByStudentId(linkedEnrollment.studentId) : Promise.resolve([]),
      getAcademyCourses(),
    ]);
    return <AcademyViewerDashboard enrollments={enrollments} courses={courses} />;
  }

  const canSeeArticles = role === "super_admin" || role === "content_editor";
  const canSeeHiring = role === "super_admin" || role === "hr_recruiter";
  // Academy/Starlink are visible to super_admin plus the role that manages
  // that specific section (teacher/technician) — not to each other.
  const canSeeAcademy = role === "super_admin" || role === "teacher";
  const canSeeStarlink = role === "super_admin" || role === "technician";
  const canSeeUsers = role === "super_admin";
  // Same domain-scoping as the Financial Transactions tab (app/admin/financial-transactions/page.tsx):
  // technician sees Starlink money only, teacher sees only their own
  // share of the fees paid by the students assigned to them.
  const canSeePayments = role === "super_admin" || role === "technician" || role === "teacher";
  const paymentsScope =
    role === "technician" ? "starlink_subscription" : role === "teacher" ? "academy_fee" : undefined;

  const [articles, subscribers, jobs, applications, academyStats, starlinkStats, usersStats, paymentsStats, problems] = await Promise.all([
    canSeeArticles ? getArticles() : undefined,
    canSeeArticles ? getConfirmedSubscribers() : undefined,
    canSeeHiring ? getJobs() : undefined,
    canSeeHiring ? getApplications() : undefined,
    canSeeAcademy ? getAcademyStats(role === "teacher" ? session.userId : undefined) : undefined,
    canSeeStarlink ? getStarlinkStats() : undefined,
    canSeeUsers ? getUsersStats() : undefined,
    canSeePayments ? getPaymentsStats(paymentsScope, role === "teacher" ? session?.userId : undefined) : undefined,
    role === "super_admin" ? getOpenProblems() : undefined,
  ]);

  const statusCount = (label: string) => paymentsStats?.byStatus.find((s) => s.label === label)?.value ?? 0;
  const thisMonthRevenue = paymentsStats?.perMonth.at(-1)?.value ?? 0;
  const hasAnything = canSeeArticles || canSeeHiring || canSeeAcademy || canSeeStarlink || canSeeUsers || canSeePayments;

  return (
    <div>
      {role === "teacher" ? (
        <div className="logo-surface rounded-3xl border-4 border-brand-dark-2 p-6 text-white">
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="mt-1 text-brand-yellow">Your students and your share, at a glance.</p>
        </div>
      ) : (
        <>
          <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Dashboard</h1>
          <p className="mt-1 text-brand-gray dark:text-white/60">
            {role === "super_admin"
              ? "The key numbers across Cyber PolCo, at a glance."
              : `The key numbers for your role: ${ROLE_LABELS[role]}.`}
          </p>
        </>
      )}

      {problems && <OpenProblems problems={problems} />}

      {!hasAnything && (
        <div className="mt-8 rounded-2xl border border-dashed border-black/15 dark:border-white/15 p-6 text-sm text-brand-gray dark:text-white/60">
          Nothing to show for your role yet.
        </div>
      )}

      {paymentsStats && (
        <Section title="Financial" icon={Wallet} href="/admin/financial-transactions" linkLabel="All transactions">
          <TileRow>
            <StatTile label={role === "teacher" ? "Your share collected" : "Total collected"} value={paymentsStats.totalCollectedLabel} icon={Wallet} href="/admin/financial-transactions" />
            <StatTile label={role === "teacher" ? "Your share this month" : "Collected this month"} value={formatDollars(thisMonthRevenue)} icon={CalendarDays} href="/admin/financial-transactions" />
            <StatTile label="Payments in progress" value={statusCount("In progress")} icon={Clock} tone="warning" href="/admin/financial-transactions" />
            <StatTile label="Failed payments" value={statusCount("Failed")} icon={AlertTriangle} tone="critical" href="/admin/financial-transactions" />
          </TileRow>
          <TrendChart title={role === "teacher" ? "Your share per month ($)" : "Revenue per month ($)"} data={paymentsStats.perMonth} />
        </Section>
      )}

      {articles && (
        <Section title="Articles" icon={Newspaper} href="/admin/articles" linkLabel="Manage articles">
          <TileRow>
            <StatTile label="Published articles" value={articles.length} icon={Newspaper} href="/admin/articles" />
            <StatTile
              label="Total views"
              value={articles.reduce((sum, a) => sum + (a.viewCount ?? 0), 0).toLocaleString("en-US")}
              icon={Eye}
              href="/admin/articles"
            />
            <StatTile
              label="Total shares"
              value={articles.reduce((sum, a) => sum + (a.shareCount ?? 0), 0).toLocaleString("en-US")}
              icon={Share2}
              href="/admin/articles"
            />
            <StatTile
              label="Email subscribers"
              value={subscribers?.length ?? 0}
              icon={Mail}
              hint="Confirmed"
              href="/admin/articles/subscribers"
            />
          </TileRow>
          <RankedBarList
            title="Most read articles"
            colorClassName="bg-brand-blue"
            items={topArticlesByViews(articles, 5).map((a) => ({ label: a.en.title, value: a.viewCount ?? 0 }))}
          />
        </Section>
      )}

      {starlinkStats && (
        <Section title="Starlink" icon={SatelliteDish} href="/admin/starlink" linkLabel="All clients">
          <TileRow>
            <StatTile label="Clients" value={starlinkStats.totalClients} icon={Users} href="/admin/starlink" />
            <StatTile label="Sites" value={starlinkStats.totalSites} icon={SatelliteDish} href="/admin/starlink" />
            <StatTile label="Payments pending" value={starlinkStats.paymentBreakdown.pending} icon={Clock} tone="warning" href="/admin/starlink" />
            <StatTile label="Payments overdue" value={starlinkStats.paymentBreakdown.overdue} icon={AlertTriangle} tone="critical" href="/admin/starlink" />
          </TileRow>
        </Section>
      )}

      {academyStats && (
        <Section title="Cyber PolCo Academy" icon={GraduationCap} href="/admin/academy/students" linkLabel="All students">
          <TileRow>
            <StatTile label="Courses" value={academyStats.totalCourses} icon={BookOpen} href="/admin/academy/courses" />
            <StatTile label="Enrolled students" value={academyStats.totalStudents} icon={Users} href="/admin/academy/students" />
            <StatTile label="Average progress" value={`${Math.round(academyStats.averageProgress)}%`} icon={TrendingUp} href="/admin/academy/students" />
            <StatTile label="Certificates issued" value={academyStats.certificatesIssued} icon={Award} href="/admin/academy/students" />
          </TileRow>
        </Section>
      )}

      {usersStats && (
        <Section title="Users" icon={UserCheck} href="/admin/users" linkLabel="Manage users">
          <TileRow>
            <StatTile label="Total accounts" value={usersStats.total} icon={Users} hint={`${usersStats.staff} staff`} href="/admin/users" />
            <StatTile label="Student accounts" value={usersStats.students} icon={GraduationCap} href="/admin/users" />
            <StatTile label="Starlink client accounts" value={usersStats.clients} icon={SatelliteDish} href="/admin/users" />
            <StatTile label="Active in last 30 days" value={usersStats.activeLast30Days} icon={UserCheck} tone="good" href="/admin/users" />
          </TileRow>
        </Section>
      )}

      {jobs && applications && (
        <Section title="Hiring" icon={Briefcase} href="/admin/applications" linkLabel="All applications">
          <TileRow>
            <StatTile
              label="Open positions"
              value={jobs.filter((j) => getEffectiveJobStatus(j) === "open").length}
              icon={Briefcase}
              href="/admin/jobs"
            />
            <StatTile label="Applications received" value={applications.length} icon={FileText} href="/admin/applications" />
          </TileRow>
        </Section>
      )}
    </div>
  );
}
