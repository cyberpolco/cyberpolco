import type { ReactNode } from "react";
import type { Role } from "@/lib/auth/roles";
import type { ViewerType } from "@/lib/db/users";

export type NavItem = { href: string; label: string; icon: ReactNode; badge?: number; locked?: boolean };
export type NavGroup = { id: string; label: string; icon: ReactNode; items: NavItem[] };
export type NavEntry = NavItem | NavGroup;

// These share one menu, so everyone sees the same portal. Teachers, learners
// and Starlink clients have portals of their own.
const SHARED_MENU_ROLES: Role[] = ["super_admin", "hr_recruiter", "content_editor", "technician"];

/**
 * "locked" = greyed out, for staff who lack the role. Only what a super admin
 * can open is shown that way: other entries are personal pages.
 */
export function navItemAccess(
  item: { roles: Role[]; viewerTypes?: ViewerType[] },
  account: { role: Role; viewerType?: ViewerType | null }
): "open" | "locked" | "hidden" {
  if (item.roles.includes(account.role)) {
    const { viewerType } = account;
    return !item.viewerTypes || (viewerType && item.viewerTypes.includes(viewerType)) ? "open" : "hidden";
  }
  return SHARED_MENU_ROLES.includes(account.role) && item.roles.includes("super_admin") ? "locked" : "hidden";
}

/** Whether this menu entry is the page being shown, or the section it's in. */
export function isNavItemActive(pathname: string, href: string): boolean {
  // My Profile sits under /admin/academy but has its own menu entry.
  if (href === "/admin/academy" && pathname.startsWith("/admin/academy/my-profile")) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Puts items with a group under it, where the group's first item was. A group
 * with a single item for this role is just that item: nothing to open.
 */
export function groupNavItems(
  items: (NavItem & { group?: string })[],
  groups: Record<string, { label: string; icon: ReactNode }>
): NavEntry[] {
  const entries: NavEntry[] = [];
  const done = new Set<string>();
  for (const { group, ...item } of items) {
    if (!group) {
      entries.push(item);
      continue;
    }
    if (done.has(group)) continue;
    done.add(group);
    const members = items.filter((i) => i.group === group).map(({ href, label, icon, badge, locked }) => ({ href, label, icon, badge, locked }));
    entries.push(members.length === 1 ? item : { id: group, ...groups[group], items: members });
  }
  return entries;
}

/** Where something is in this person's menu, e.g. "Messages › Inquiries". `place` is a page's href or a group's id. */
export function navPlaceLabel(entries: NavEntry[], place: string): string | null {
  for (const entry of entries) {
    if (!("items" in entry)) {
      if (entry.href === place) return entry.label;
      continue;
    }
    if (entry.id === place) return entry.label;
    const item = entry.items.find((i) => i.href === place);
    if (item) return `${entry.label} › ${item.label}`;
  }
  return null;
}
