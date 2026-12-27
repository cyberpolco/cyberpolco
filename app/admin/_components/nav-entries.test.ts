import { describe, expect, it } from "vitest";
import { groupNavItems, isNavItemActive, navItemAccess } from "./nav-entries";

const item = (href: string, group?: string) => ({ href, label: href, icon: null, group });
const groups = { finance: { label: "Finance", icon: null } };

describe("groupNavItems", () => {
  it("puts grouped items in one submenu, where the first one was", () => {
    const entries = groupNavItems([item("/a"), item("/tx", "finance"), item("/b"), item("/gifts", "finance")], groups);
    expect(entries.map((e) => ("items" in e ? [e.label, e.items.map((i) => i.href)] : e.href))).toEqual([
      "/a",
      ["Finance", ["/tx", "/gifts"]],
      "/b",
    ]);
  });

  it("shows a plain link when a role only has one item of the group", () => {
    expect(groupNavItems([item("/tx", "finance")], groups)).toMatchObject([{ href: "/tx" }]);
  });
});

describe("navItemAccess", () => {
  const donations = { roles: ["super_admin" as const] };
  const myProfile = { roles: ["technician" as const] };

  it("locks for staff what they can't open, instead of hiding it", () => {
    expect(navItemAccess(donations, { role: "super_admin" })).toBe("open");
    for (const role of ["hr_recruiter", "content_editor", "technician"] as const) {
      expect(navItemAccess(donations, { role })).toBe("locked");
    }
  });

  it("shows teachers, learners and clients only their own entries", () => {
    expect(navItemAccess(donations, { role: "teacher" })).toBe("hidden");
    expect(navItemAccess(donations, { role: "viewer", viewerType: "academy_student" })).toBe("hidden");
    const speedTest = { roles: ["viewer" as const], viewerTypes: ["starlink_client" as const] };
    expect(navItemAccess(speedTest, { role: "viewer", viewerType: "starlink_client" })).toBe("open");
    expect(navItemAccess(speedTest, { role: "viewer", viewerType: "academy_student" })).toBe("hidden");
  });

  it("never shows someone else's personal pages", () => {
    expect(navItemAccess(myProfile, { role: "super_admin" })).toBe("hidden");
  });
});

describe("isNavItemActive", () => {
  it("covers a section's pages, but not look-alikes", () => {
    expect(isNavItemActive("/admin/donations/1", "/admin/donations")).toBe(true);
    expect(isNavItemActive("/admin/donations-old", "/admin/donations")).toBe(false);
    expect(isNavItemActive("/admin/academy/my-profile", "/admin/academy")).toBe(false);
  });
});
