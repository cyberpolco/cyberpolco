"use client";

import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import AdminNavLink from "./AdminNavLink";
import { usePortalI18n } from "./PortalI18n";

const MAIN_PAGE = "/admin/dashboard";

// Shown by the layout on the pages opened straight from the menu. Pages
// further in have their own BackLink to the page above them.
export default function BackToMain({ menuHrefs }: { menuHrefs: string[] }) {
  const pathname = usePathname();
  const { t } = usePortalI18n();
  if (pathname === MAIN_PAGE || !menuHrefs.includes(pathname)) return null;

  return (
    <div className="mb-5">
      <AdminNavLink
        href={MAIN_PAGE}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-black/10 bg-white px-4 text-sm font-semibold text-brand-dark hover:border-brand-blue hover:text-brand-blue dark:border-white/15 dark:bg-brand-dark-2 dark:text-white dark:hover:border-white/40"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        {t.chrome.backToMain}
      </AdminNavLink>
    </div>
  );
}
