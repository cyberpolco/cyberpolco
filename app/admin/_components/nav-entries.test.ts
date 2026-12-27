import { describe, expect, it } from "vitest";
import { groupNavItems, isNavItemActive } from "./nav-entries";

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

describe("isNavItemActive", () => {
  it("covers a section's pages, but not look-alikes", () => {
    expect(isNavItemActive("/admin/donations/1", "/admin/donations")).toBe(true);
    expect(isNavItemActive("/admin/donations-old", "/admin/donations")).toBe(false);
    expect(isNavItemActive("/admin/academy/my-profile", "/admin/academy")).toBe(false);
  });
});
