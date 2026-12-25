"use client";

import { useState } from "react";
import { Menu, X } from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import AdminNavLink from "./AdminNavLink";
import LogoutButton from "./LogoutButton";
import PortalWordmark from "./PortalWordmark";
import { navLinkClass } from "./nav-link-class";
import { logoutAction } from "@/lib/actions/auth";
import { APP_VERSION } from "@/lib/version";
import LanguageToggle from "./LanguageToggle";
import { usePortalI18n } from "./PortalI18n";

type NavItem = { href: string; label: string; icon: React.ReactNode; badge?: number };

export default function MobileNav({
  navItems,
  roleBadge,
  isDark,
  showLanguage = false,
  branded = false,
}: {
  navItems: NavItem[];
  roleBadge: string;
  isDark: boolean;
  showLanguage?: boolean;
  branded?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { t } = usePortalI18n();

  return (
    <div className="md:hidden">
      <header
        className={`flex items-center justify-between gap-3 px-4 py-3 ${
          branded
            ? "dark logo-surface border-b-4 border-brand-dark-2"
            : "border-b border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2"
        }`}
      >
        <PortalWordmark roleBadge={roleBadge} branded={branded} />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t.chrome.openMenu}
          className="rounded-lg p-2 text-brand-dark hover:bg-brand-blue/10 dark:text-white"
        >
          <Menu size={22} />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/40" onClick={() => setOpen(false)} aria-hidden="true" />
          <div
            className={`flex w-72 max-w-[80vw] flex-col overflow-y-auto p-5 ${
              branded ? "dark logo-surface" : "bg-white dark:bg-brand-dark-2"
            }`}
          >
            <div className="mb-8 flex items-center justify-between gap-3">
              <PortalWordmark roleBadge={roleBadge} branded={branded} />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.chrome.closeMenu}
                className="rounded-lg p-2 text-brand-dark hover:bg-brand-red/10 dark:text-white"
              >
                <X size={20} />
              </button>
            </div>
            <nav className="flex-1 space-y-1">
              {navItems.map((item) => (
                <AdminNavLink
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={navLinkClass(branded)}
                >
                  {item.icon}
                  {item.label}
                  {item.badge !== undefined && (
                    <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-red px-1.5 text-xs font-semibold text-white">
                      {item.badge}
                    </span>
                  )}
                </AdminNavLink>
              ))}
            </nav>
            {showLanguage && <LanguageToggle className="mb-3 px-1" />}
            <p className="mb-1 text-center text-[11px] text-brand-gray/60 dark:text-white/30">v{APP_VERSION}</p>
            <ThemeToggle initialTheme={isDark ? "dark" : "light"} />
            <form action={logoutAction}>
              <LogoutButton />
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
