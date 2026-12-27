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
} from "lucide-react";
import { getSession } from "@/lib/auth/rbac";
import { logoutAction } from "@/lib/actions/auth";
import type { Role } from "@/lib/auth/roles";
import type { ViewerType } from "@/lib/db/users";
import { getStarlinkClientById, getOpenHelpRequestsCount } from "@/lib/db/starlink";
import { getAcademyEnrollmentById } from "@/lib/db/academy";
import { getUnreadInquiriesCount } from "@/lib/db/inquiries";
import { inquiryTopicLimit } from "@/lib/inquiries-topic";
import { getPendingChangesCount } from "@/lib/db/pending-changes";
import { getUserById } from "@/lib/db/users";
import ThemeToggle from "@/app/admin/_components/ThemeToggle";
import BackToMain from "@/app/admin/_components/BackToMain";
import MobileNav from "@/app/admin/_components/MobileNav";
import AdminNavLink from "@/app/admin/_components/AdminNavLink";
import PortalWordmark from "@/app/admin/_components/PortalWordmark";
import { navLinkClass } from "@/app/admin/_components/nav-link-class";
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

const navItems: {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: Role[];
  // When set, further restricts a "viewer" role entry to a specific
  // viewerType — e.g. the academy_student self-service pages shouldn't show
  // up for starlink_client viewers.
  viewerTypes?: ViewerType[];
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
  },
  { href: "/admin/donations", label: "Donations", icon: HandHeart, roles: ["super_admin"] },
  { href: "/admin/articles", label: "Articles", icon: Newspaper, roles: ["super_admin", "content_editor"] },
  { href: "/admin/cms", label: "CMS", icon: FileStack, roles: ["super_admin", "content_editor"] },
  { href: "/admin/jobs", label: "Jobs", icon: Briefcase, roles: ["super_admin", "hr_recruiter"] },
  {
    href: "/admin/inquiries",
    label: "Inquiries",
    icon: Inbox,
    roles: ["super_admin", "hr_recruiter", "technician", "teacher"],
  },
  {
    href: "/admin/applications",
    label: "Applications",
    icon: FileText,
    roles: ["super_admin", "hr_recruiter"],
  },
  { href: "/admin/users", label: "Users", icon: Users, roles: ["super_admin"] },
  { href: "/admin/activity-log", label: "Activity log", icon: ScrollText, roles: ["super_admin"] },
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
    href: "/admin/starlink/get-help",
    label: "Get Help",
    icon: LifeBuoy,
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
  {
    href: "/admin/pending-changes",
    label: "Pending changes",
    icon: ClipboardCheck,
    roles: ["super_admin"],
  },
  {
    href: "/admin/templates",
    label: "Templates",
    icon: Mail,
    roles: ["super_admin", "hr_recruiter"],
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
  { href: "/admin/whatsapp", label: "WhatsApp", icon: MessageCircle, roles: ["super_admin"] },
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
  const showChrome = Boolean(session) && !session?.mustChangePassword;
  const isStudent = session?.role === "viewer" && session.viewerType === "academy_student";
  const isStarlinkClient = session?.role === "viewer" && session.viewerType === "starlink_client";
  // Viewers (learners and Starlink clients) pick FR/EN; staff stay English.
  const showLanguage = isStudent || isStarlinkClient;
  const showBackToMain = isStudent || isStarlinkClient || session?.role === "teacher";
  // Learners and teachers get the logo's colours, on a white menu.
  const branded = isStudent || session?.role === "teacher";
  const { locale, t } = await getPortalI18n();
  // Learner menu labels follow their chosen language.
  const LEARNER_LABELS: Record<string, string> = {
    "/admin/dashboard": t.nav.dashboard,
    "/admin/academy/my-courses": t.nav.myCourses,
    "/admin/academy/progress": t.nav.progressReport,
    "/admin/academy/profile": t.nav.myInformation,
  };
  const STARLINK_CLIENT_LABELS: Record<string, string> = {
    "/admin/dashboard": t.starlink.nav.dashboard,
    "/admin/starlink/my-info": t.starlink.nav.myInfo,
    "/admin/starlink/speed-test": t.starlink.nav.speedTest,
    "/admin/starlink/get-help": t.starlink.nav.getHelp,
  };
  const visibleNavItems = session
    ? navItems.filter(
        (item) =>
          item.roles.includes(session.role) &&
          (!item.viewerTypes || (session.viewerType && item.viewerTypes.includes(session.viewerType)))
      )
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

  // Only super_admin/technician manage Starlink clients at all.
  const canSeeStarlink = session?.role === "super_admin" || session?.role === "technician";
  const openHelpRequestCount = canSeeStarlink ? await getOpenHelpRequestsCount() : 0;

  const BADGE_COUNTS_BY_HREF: Record<string, number> = {
    "/admin/inquiries": unreadInquiriesCount,
    "/admin/pending-changes": pendingChangesCount,
    "/admin/starlink": openHelpRequestCount,
  };
  const navItemsWithBadges = visibleNavItems.map((item) => {
    const count = BADGE_COUNTS_BY_HREF[item.href];
    const label = isStudent
      ? (LEARNER_LABELS[item.href] ?? item.label)
      : isStarlinkClient
        ? (STARLINK_CLIENT_LABELS[item.href] ?? item.label)
        : item.label;
    return { ...item, label, badge: count > 0 ? count : undefined };
  });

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
        className={`min-h-screen bg-brand-dark-2/5 font-sans text-brand-dark antialiased dark:text-white ${branded ? "dark:bg-brand-black" : "dark:bg-brand-dark"}`}
      >
        <PortalI18nProvider locale={locale}>
        <ToastProvider>
          {showChrome ? (
            <NavProgressProvider>
              <AdminProgressBar />
              <div className="flex min-h-screen flex-col md:flex-row">
                <MobileNav
                  navItems={navItemsWithBadges.map((item) => ({
                    href: item.href,
                    label: item.label,
                    icon: <item.icon size={18} />,
                    badge: item.badge,
                  }))}
                  roleBadge={roleBadge}
                  isDark={isDark}
                  showLanguage={showLanguage}
                  branded={branded}
                />
                <aside
                  className={`hidden w-60 shrink-0 flex-col p-5 md:flex ${
                    branded
                      ? "border-r border-brand-dark-2/15 bg-white dark:border-white/10 dark:bg-brand-dark-2"
                      : "border-r border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2"
                  }`}
                >
                  <div className="mb-8">
                    <PortalWordmark roleBadge={roleBadge} branded={branded} />
                  </div>
                  <nav className="flex-1 space-y-1">
                    {navItemsWithBadges.map((item) => {
                      const Icon = item.icon;
                      return (
                        <AdminNavLink
                          key={item.href}
                          href={item.href}
                          className={navLinkClass(branded)}
                        >
                          <Icon size={18} />
                          {item.label}
                          {item.badge !== undefined && (
                            <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-red px-1.5 text-xs font-semibold text-white">
                              {item.badge}
                            </span>
                          )}
                        </AdminNavLink>
                      );
                    })}
                  </nav>
                  {showLanguage && <LanguageToggle className="mb-3 px-1" />}
                  <p className="mb-1 text-center text-[11px] text-brand-gray/60 dark:text-white/30">v{APP_VERSION}</p>
                  <ThemeToggle initialTheme={isDark ? "dark" : "light"} />
                  <form action={logoutAction}>
                    <LogoutButton />
                  </form>
                </aside>
                <main className={isStudent ? "min-w-0 flex-1 px-4 pb-36 pt-5 sm:px-6 md:p-10" : "flex-1 p-6 md:p-10"}>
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
