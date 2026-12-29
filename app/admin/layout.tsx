import type { Metadata } from "next";
import { cookies } from "next/headers";
import {
  LayoutDashboard,
  Newspaper,
  FileStack,
  Briefcase,
  Inbox,
  FileText,
  Users,
  SatelliteDish,
  GraduationCap,
  ClipboardCheck,
  BookOpen,
  TrendingUp,
  UserCircle,
  History,
  Gauge,
  LifeBuoy,
  Mail,
  MessageCircle,
  Wallet,
  Home,
  HandHeart,
  ScrollText,
  Landmark,
  UserSearch,
  Globe,
  MessagesSquare,
  ShieldCheck,
} from "lucide-react";
import { getSession } from "@/lib/auth/rbac";
import { pendingAgreement } from "@/lib/policy/agreement";
import PolicyLink from "./_components/PolicyLink";
import { logoutAction } from "@/lib/actions/auth";
import type { Role } from "@/lib/auth/roles";
import type { ViewerType } from "@/lib/db/users";
import { getStarlinkClientById } from "@/lib/db/starlink";
import { countNewReports } from "@/lib/db/reports";
import { reporterTypesFor } from "@/lib/reports/rules";
import { getAcademyEnrollmentById } from "@/lib/db/academy";
import { getUnreadInquiriesCount } from "@/lib/db/inquiries";
import { inquiryTopicLimit } from "@/lib/inquiries-topic";
import { getPendingChangesCount } from "@/lib/db/pending-changes";
import { getUserById } from "@/lib/db/users";
import ThemeToggle from "@/app/admin/_components/ThemeToggle";
import BackToMain from "@/app/admin/_components/BackToMain";
import MobileNav from "@/app/admin/_components/MobileNav";
import PortalNav from "@/app/admin/_components/PortalNav";
import { groupNavItems, navItemAccess } from "@/app/admin/_components/nav-entries";
import Walkthrough from "@/app/admin/_components/Walkthrough";
import { walkthroughSteps } from "@/lib/onboarding/steps";
import PortalWordmark from "@/app/admin/_components/PortalWordmark";
import LogoutButton from "@/app/admin/_components/LogoutButton";
import { NavProgressProvider } from "@/app/admin/_components/NavProgressContext";
import AdminProgressBar from "@/app/admin/_components/AdminProgressBar";
import StudentBottomNav from "@/app/admin/academy/_components/learner/StudentBottomNav";
import ReferFriendCard from "@/app/admin/academy/_components/learner/ReferFriendCard";
import { getReferralSummary, type ReferralSummary } from "@/lib/db/referrals";
import { BASE_URL } from "@/lib/seo";
import { getPortalI18n } from "@/lib/i18n/portal";
import { PortalI18nProvider } from "@/app/admin/_components/PortalI18n";
import LanguageToggle from "@/app/admin/_components/LanguageToggle";
import { ToastProvider } from "@/components/ui/toast";
import { APP_VERSION } from "@/lib/version";
import "../globals.css";

const THEME_COOKIE_NAME = "cp_admin_theme";

export const metadata: Metadata = {
  title: "Cyber PolCo — Admin",
  robots: { index: false, follow: false },
};

// Submenus. Items join one with `group`.
const NAV_GROUPS = {
  finance: { label: "Finance", icon: <Landmark size={18} /> },
  website: { label: "Website", icon: <Globe size={18} /> },
  hr: { label: "HR", icon: <UserSearch size={18} /> },
  messages: { label: "Messages", icon: <MessagesSquare size={18} /> },
  admin: { label: "Admin", icon: <ShieldCheck size={18} /> },
};

const navItems: {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: Role[];
  // When set, further restricts a "viewer" role entry to a specific
  // viewerType — e.g. the academy_student self-service pages shouldn't show
  // up for starlink_client viewers.
  viewerTypes?: ViewerType[];
  group?: keyof typeof NAV_GROUPS;
}[] = [
  {
    href: "/admin/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    roles: ["super_admin", "content_editor", "hr_recruiter", "technician", "teacher", "viewer"],
  },
  {
    href: "/admin/financial-transactions",
    label: "Financial Transactions",
    icon: Wallet,
    roles: ["super_admin", "technician", "teacher"],
    group: "finance",
  },
  { href: "/admin/donations", label: "Donations", icon: HandHeart, roles: ["super_admin"], group: "finance" },
  { href: "/admin/articles", label: "Articles", icon: Newspaper, roles: ["super_admin", "content_editor"], group: "website" },
  { href: "/admin/cms", label: "CMS", icon: FileStack, roles: ["super_admin", "content_editor"], group: "website" },
  { href: "/admin/jobs", label: "Jobs", icon: Briefcase, roles: ["super_admin", "hr_recruiter"], group: "hr" },
  {
    href: "/admin/inquiries",
    label: "Inquiries",
    icon: Inbox,
    roles: ["super_admin", "hr_recruiter", "technician", "teacher"],
    group: "messages",
  },
  {
    href: "/admin/reports",
    label: "Reported issues",
    icon: LifeBuoy,
    roles: ["super_admin", "technician"],
    group: "messages",
  },
  {
    href: "/admin/applications",
    label: "Applications",
    icon: FileText,
    roles: ["super_admin", "hr_recruiter"],
    group: "hr",
  },
  { href: "/admin/users", label: "Users", icon: Users, roles: ["super_admin"], group: "admin" },
  {
    href: "/admin/starlink",
    label: "Starlink Management",
    icon: SatelliteDish,
    roles: ["super_admin", "technician"],
  },
  {
    href: "/admin/starlink/my-info",
    label: "My Info",
    icon: UserCircle,
    roles: ["viewer"],
    viewerTypes: ["starlink_client"],
  },
  {
    href: "/admin/starlink/speed-test",
    label: "Speed Test",
    icon: Gauge,
    roles: ["viewer"],
    viewerTypes: ["starlink_client"],
  },
  {
    href: "/admin/academy",
    label: "Cyber PolCo Academy",
    icon: GraduationCap,
    roles: ["super_admin", "teacher"],
  },
  {
    href: "/admin/academy/my-courses",
    label: "My Courses",
    icon: BookOpen,
    roles: ["viewer"],
    viewerTypes: ["academy_student"],
  },
  {
    href: "/admin/academy/progress",
    label: "Progress Report",
    icon: TrendingUp,
    roles: ["viewer"],
    viewerTypes: ["academy_student"],
  },
  {
    href: "/admin/academy/profile",
    label: "My Information",
    icon: UserCircle,
    roles: ["viewer"],
    viewerTypes: ["academy_student"],
  },
  {
    href: "/admin/academy/my-profile",
    label: "My Profile",
    icon: UserCircle,
    roles: ["teacher"],
  },
  { href: "/admin/report-issue", label: "Report an issue", icon: LifeBuoy, roles: ["viewer"] },
  {
    href: "/admin/pending-changes",
    label: "Pending changes",
    icon: ClipboardCheck,
    roles: ["super_admin"],
    group: "admin",
  },
  { href: "/admin/activity-log", label: "Activity log", icon: ScrollText, roles: ["super_admin"], group: "admin" },
  { href: "/admin/whatsapp", label: "WhatsApp", icon: MessageCircle, roles: ["super_admin"], group: "messages" },
  {
    href: "/admin/templates",
    label: "Templates",
    icon: Mail,
    roles: ["super_admin", "hr_recruiter"],
    group: "messages",
  },
  {
    href: "/admin/my-submissions",
    label: "My Submissions",
    icon: History,
    roles: ["content_editor", "technician", "teacher", "hr_recruiter"],
  },
  {
    href: "/admin/my-profile",
    label: "My Profile",
    icon: UserCircle,
    roles: ["technician", "hr_recruiter", "content_editor"],
  },
];

const ROLE_BADGES: Record<Exclude<Role, "viewer">, string> = {
  super_admin: "Admin",
  hr_recruiter: "HR",
  content_editor: "Publisher",
  technician: "Technician",
  teacher: "Teacher",
};

async function getRoleBadge(
  session: Awaited<ReturnType<typeof getSession>>
): Promise<string> {
  if (!session) return "Admin";

  if (session.role !== "viewer") {
    const user = await getUserById(session.userId);
    return user?.name || ROLE_BADGES[session.role];
  }

  if (session.viewerType === "starlink_client" && session.linkedId) {
    const client = await getStarlinkClientById(session.linkedId);
    return client?.clientId ?? "Client";
  }
  if (session.viewerType === "academy_student" && session.linkedId) {
    const enrollment = await getAcademyEnrollmentById(session.linkedId);
    return enrollment?.studentId ?? "Student";
  }
  return "Student/Client";
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  const showChrome = Boolean(session) && !session?.mustChangePassword && !pendingAgreement(session!);
  const showPolicyLink = Boolean(session) && session!.role !== "viewer";
  const isStudent = session?.role === "viewer" && session.viewerType === "academy_student";
  const isStarlinkClient = session?.role === "viewer" && session.viewerType === "starlink_client";
  // Viewers (learners and Starlink clients) pick FR/EN; staff stay English.
  const showLanguage = isStudent || isStarlinkClient;
  const showBackToMain = isStudent || isStarlinkClient || session?.role === "teacher";
  const { locale, t } = await getPortalI18n();
  // Learner menu labels follow their chosen language.
  const LEARNER_LABELS: Record<string, string> = {
    "/admin/dashboard": t.nav.dashboard,
    "/admin/academy/my-courses": t.nav.myCourses,
    "/admin/academy/progress": t.nav.progressReport,
    "/admin/academy/profile": t.nav.myInformation,
    "/admin/report-issue": t.reports.title,
  };
  const STARLINK_CLIENT_LABELS: Record<string, string> = {
    "/admin/dashboard": t.starlink.nav.dashboard,
    "/admin/starlink/my-info": t.starlink.nav.myInfo,
    "/admin/starlink/speed-test": t.starlink.nav.speedTest,
    "/admin/report-issue": t.reports.title,
  };
  const visibleNavItems = session
    ? navItems
        .map((item) => ({ ...item, access: navItemAccess(item, session) }))
        .filter((item) => item.access !== "hidden")
    : [];
  const roleBadge = await getRoleBadge(session);

  // Only queried for roles that can see Inquiries at all, to avoid an
  // unnecessary DB round-trip for everyone else.
  const canSeeInquiries =
    session?.role === "super_admin" ||
    session?.role === "hr_recruiter" ||
    session?.role === "technician" ||
    session?.role === "teacher";
  const unreadInquiriesCount = canSeeInquiries
    ? await getUnreadInquiriesCount(inquiryTopicLimit(session.role))
    : 0;

  // Only super_admin has a "Pending changes" nav item at all — see navItems.
  const pendingChangesCount =
    session?.role === "super_admin" ? await getPendingChangesCount("pending") : 0;

  const newReportsCount = session ? await countNewReports(reporterTypesFor(session.role)) : 0;

  const BADGE_COUNTS_BY_HREF: Record<string, number> = {
    "/admin/inquiries": unreadInquiriesCount,
    "/admin/pending-changes": pendingChangesCount,
    "/admin/reports": newReportsCount,
  };
  const labelledNavItems = visibleNavItems.map((item) => {
    const count = BADGE_COUNTS_BY_HREF[item.href];
    const label = isStudent
      ? (LEARNER_LABELS[item.href] ?? item.label)
      : isStarlinkClient
        ? (STARLINK_CLIENT_LABELS[item.href] ?? item.label)
        : item.label;
    return {
      href: item.href,
      label,
      icon: <item.icon size={18} />,
      badge: count > 0 ? count : undefined,
      locked: item.access === "locked",
      group: item.group,
    };
  });
  const navEntries = groupNavItems(labelledNavItems, NAV_GROUPS);

  // First login only: covers the portal until they reach the last step.
  const walkthrough = showChrome && session!.walkthroughDue ? walkthroughSteps(session!, locale) : [];
  const inWalkthrough = walkthrough.length > 0;

  // Refer-a-friend card on every learner page. A failure here must never
  // take the learner's pages down, so it just hides the card.
  let referral: ReferralSummary | null = null;
  if (isStudent && session.linkedId && !session.mustChangePassword) {
    try {
      const linked = await getAcademyEnrollmentById(session.linkedId);
      if (linked) referral = await getReferralSummary(linked.studentId);
    } catch (err) {
      console.error("Failed to load referral summary:", err);
    }
  }

  const cookieStore = await cookies();
  const isDark = cookieStore.get(THEME_COOKIE_NAME)?.value === "dark";

  return (
    <html lang={locale} className={isDark ? "dark" : undefined}>
      <body
        className="min-h-screen bg-brand-dark-2/5 font-sans text-brand-dark antialiased dark:bg-brand-black dark:text-white"
      >
        <PortalI18nProvider locale={locale}>
        <ToastProvider>
          {showChrome ? (
            <NavProgressProvider>
              <AdminProgressBar />
              <div inert={inWalkthrough} className="flex min-h-screen flex-col md:flex-row">
                <MobileNav
                  entries={navEntries}
                  roleBadge={roleBadge}
                  isDark={isDark}
                  showLanguage={showLanguage}
                  showPolicyLink={showPolicyLink}
                />
                {/* Stays in view while long pages scroll. */}
                <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col overflow-y-auto border-r border-brand-dark-2/15 bg-white p-5 dark:border-white/10 dark:bg-brand-dark-2 md:flex">
                  <div className="mb-8">
                    <PortalWordmark roleBadge={roleBadge} />
                  </div>
                  <PortalNav entries={navEntries} />
                  {showLanguage && <LanguageToggle className="mb-3 px-1" />}
                  {showPolicyLink && <PolicyLink />}
                  <p className="mb-1 text-center text-[11px] text-brand-gray/60 dark:text-white/30">v{APP_VERSION}</p>
                  <ThemeToggle initialTheme={isDark ? "dark" : "light"} />
                  <form action={logoutAction}>
                    <LogoutButton />
                  </form>
                </aside>
                <main className={isStudent ? "min-w-0 flex-1 px-4 pb-36 pt-5 sm:px-6 md:p-10" : "min-w-0 flex-1 px-4 py-6 sm:px-6 md:p-10"}>
                  <div className="mx-auto max-w-[88rem]">
                    {showBackToMain && <BackToMain menuHrefs={visibleNavItems.map((item) => item.href)} />}
                    {children}
                    {referral && (
                      <ReferFriendCard
                        link={`${BASE_URL}/${locale}/academy/register?ref=${referral.code}`}
                        friendsJoined={referral.friendsJoined}
                        readyPayPercent={referral.readyPayPercent}
                        rewardInUse={referral.rewardInUse}
                      />
                    )}
                  </div>
                </main>
                {isStudent && (
                  <StudentBottomNav
                    tabs={[
                      { href: "/admin/dashboard", label: t.nav.home, icon: <Home size={20} /> },
                      { href: "/admin/academy/my-courses", label: t.nav.courses, icon: <BookOpen size={20} /> },
                      { href: "/admin/academy/progress", label: t.nav.progress, icon: <TrendingUp size={20} /> },
                      { href: "/admin/academy/profile", label: t.nav.profile, icon: <UserCircle size={20} /> },
                    ]}
                  />
                )}
              </div>
              {/* After the portal, so that the phone menu is listening by the time it starts. */}
              {inWalkthrough && (
                <Walkthrough steps={walkthrough} showLanguage={showLanguage} hasBottomNav={isStudent} />
              )}
            </NavProgressProvider>
          ) : (
            children
          )}
        </ToastProvider>
        </PortalI18nProvider>
      </body>
    </html>
  );
}
