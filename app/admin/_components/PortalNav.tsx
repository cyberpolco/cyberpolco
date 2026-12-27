"use client";

import { useCallback, useId, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, Lock } from "lucide-react";
import AccessRestricted from "./AccessRestricted";
import AdminNavLink from "./AdminNavLink";
import { lockedNavClass, navLinkClass } from "./nav-link-class";
import { isNavItemActive, type NavEntry, type NavGroup, type NavItem } from "./nav-entries";

// Quick start, soft landing.
const EASE = "ease-[cubic-bezier(0.32,0.72,0,1)]";
const STAGGER_MS = 60;

/** The portal's menu entries, in the sidebar and in the phone menu. */
export default function PortalNav({
  entries,
  branded,
  onNavigate,
}: {
  entries: NavEntry[];
  branded: boolean;
  onNavigate?: () => void;
}) {
  const [denied, setDenied] = useState<string | null>(null);
  const closeDenied = useCallback(() => setDenied(null), []);
  const shared = { branded, onNavigate, onDenied: setDenied };

  return (
    <nav className="flex-1 space-y-1">
      {entries.map((entry) => {
        if (!("items" in entry)) return <Entry key={entry.href} item={entry} {...shared} />;
        // Nothing to open in it: the whole menu is locked.
        return entry.items.every((item) => item.locked) ? (
          <LockedEntry key={entry.id} icon={entry.icon} label={entry.label} onDenied={setDenied} />
        ) : (
          <Submenu key={entry.id} group={entry} {...shared} />
        );
      })}
      {denied && <AccessRestricted section={denied} onClose={closeDenied} />}
    </nav>
  );
}

type Shared = { branded: boolean; onNavigate?: () => void; onDenied: (label: string) => void };

function Entry({ item, branded, onNavigate, onDenied }: { item: NavItem } & Shared) {
  if (item.locked) return <LockedEntry icon={item.icon} label={item.label} onDenied={onDenied} />;
  return (
    <AdminNavLink href={item.href} onClick={onNavigate} className={navLinkClass(branded)}>
      {item.icon}
      {item.label}
      <Badge count={item.badge} />
    </AdminNavLink>
  );
}

function LockedEntry({ icon, label, onDenied }: Pick<NavItem, "icon" | "label"> & Pick<Shared, "onDenied">) {
  return (
    <button type="button" onClick={() => onDenied(label)} aria-haspopup="dialog" className={lockedNavClass}>
      {icon}
      {label}
      <span className="sr-only">(restricted)</span>
      <Lock size={14} aria-hidden className="ml-auto" />
    </button>
  );
}

function Submenu({ group, ...shared }: { group: NavGroup } & Shared) {
  const pathname = usePathname();
  const panelId = useId();
  const hasCurrent = group.items.some((item) => isNavItemActive(pathname, item.href));
  const [open, setOpen] = useState(hasCurrent);
  // Arriving on one of its pages from elsewhere opens it; after that it stays
  // as the person left it.
  const [hadCurrent, setHadCurrent] = useState(hasCurrent);
  if (hasCurrent !== hadCurrent) {
    setHadCurrent(hasCurrent);
    if (hasCurrent) setOpen(true);
  }
  const badge = group.items.reduce((sum, item) => sum + (item.badge ?? 0), 0);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={panelId}
        className={`w-full text-left ${navLinkClass(shared.branded)} ${
          hasCurrent ? "font-semibold text-brand-blue dark:text-white" : ""
        }`}
      >
        {group.icon}
        {group.label}
        <span className="ml-auto flex items-center gap-2">
          {!open && <Badge count={badge || undefined} />}
          <ChevronDown
            size={16}
            aria-hidden
            className={`transition-transform duration-[380ms] ${EASE} ${open ? "rotate-180" : ""}`}
          />
        </span>
      </button>

      {/* Animating grid rows from 0fr to 1fr opens to the exact height. */}
      <div
        id={panelId}
        inert={!open}
        className={`grid transition-[grid-template-rows] duration-[380ms] ${EASE} ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="relative ml-5 pl-3">
            <span
              aria-hidden
              className={`absolute inset-y-1 left-0 w-px origin-top bg-brand-blue/30 transition-transform duration-[380ms] dark:bg-white/20 ${EASE} ${open ? "scale-y-100" : "scale-y-0"}`}
            />
            <ul className="space-y-1 py-1">
              {group.items.map((item, i) => (
                <li
                  key={item.href}
                  // One after the other when opening, all together when closing.
                  style={{ transitionDelay: open ? `${80 + i * STAGGER_MS}ms` : "0ms" }}
                  className={`transition-[opacity,translate] ${EASE} ${
                    open ? "translate-y-0 opacity-100 duration-[380ms]" : "-translate-y-2 opacity-0 duration-150"
                  }`}
                >
                  <Entry item={item} {...shared} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

function Badge({ count }: { count?: number }) {
  if (count === undefined) return null;
  return (
    <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-red px-1.5 text-xs font-semibold text-white">
      {count}
    </span>
  );
}
