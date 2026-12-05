"use client";

import AdminNavLink from "@/app/admin/_components/AdminNavLink";
import { usePortalI18n } from "@/app/admin/_components/PortalI18n";

type Tab = { href: string; label: string; icon: React.ReactNode };

// Thumb-reachable tab bar for learners on phones. The hamburger menu stays
// for theme/logout; this covers the four places a learner actually goes.
export default function StudentBottomNav({ tabs }: { tabs: Tab[] }) {
  const { t } = usePortalI18n();
  return (
    <nav
      aria-label={t.nav.navigation}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-black/5 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-white/10 dark:bg-brand-dark-2/95 md:hidden"
    >
      <ul className="grid grid-cols-4">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <AdminNavLink
              href={tab.href}
              className="flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-2 text-[11px] font-medium text-brand-gray aria-[current=page]:text-brand-blue dark:text-white/50 dark:aria-[current=page]:text-white"
            >
              {tab.icon}
              {tab.label}
            </AdminNavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
