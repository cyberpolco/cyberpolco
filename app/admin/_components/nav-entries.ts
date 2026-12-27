import type { ReactNode } from "react";

export type NavItem = { href: string; label: string; icon: ReactNode; badge?: number };
export type NavGroup = { id: string; label: string; icon: ReactNode; items: NavItem[] };
export type NavEntry = NavItem | NavGroup;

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
    const members = items.filter((i) => i.group === group).map(({ href, label, icon, badge }) => ({ href, label, icon, badge }));
    entries.push(members.length === 1 ? item : { id: group, ...groups[group], items: members });
  }
  return entries;
}
