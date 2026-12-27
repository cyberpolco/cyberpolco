import { describe, expect, it } from "vitest";
import { navPlaceLabel } from "@/app/admin/_components/nav-entries";
import { isRouteAllowed, ROLES, type Role } from "@/lib/auth/roles";
import type { ViewerType } from "@/lib/db/users";
import { MAX_STEPS, walkthroughSteps } from "./steps";

const accounts: { role: Role; viewerType?: ViewerType }[] = [
  ...ROLES.filter((r) => r !== "viewer").map((role) => ({ role })),
  { role: "viewer", viewerType: "academy_student" },
  { role: "viewer", viewerType: "starlink_client" },
];

describe("walkthroughSteps", () => {
  it.each(accounts)("gives $role $viewerType a few steps, only about pages they can open", (account) => {
    for (const locale of ["en", "fr"] as const) {
      const steps = walkthroughSteps(account, locale);
      expect(steps.length).toBeGreaterThan(1);
      expect(steps.length).toBeLessThanOrEqual(MAX_STEPS);
      for (const place of steps.flatMap((s) => s.places ?? [])) {
        if (place.startsWith("/")) expect(isRouteAllowed(place, account.role), place).toBe(true);
        else expect(account.role).toBe("super_admin");
      }
    }
  });

  it("covers the same places in both languages", () => {
    for (const viewerType of ["academy_student", "starlink_client"] as const) {
      const places = (locale: "en" | "fr") => walkthroughSteps({ role: "viewer", viewerType }, locale).map((s) => s.places);
      expect(places("fr")).toEqual(places("en"));
    }
  });
});

describe("navPlaceLabel", () => {
  const entries = [
    { href: "/admin/dashboard", label: "Dashboard", icon: null },
    { id: "messages", label: "Messages", icon: null, items: [{ href: "/admin/inquiries", label: "Inquiries", icon: null }] },
  ];

  it("names pages, submenus and pages inside them", () => {
    expect(navPlaceLabel(entries, "/admin/dashboard")).toBe("Dashboard");
    expect(navPlaceLabel(entries, "messages")).toBe("Messages");
    expect(navPlaceLabel(entries, "/admin/inquiries")).toBe("Messages › Inquiries");
    expect(navPlaceLabel(entries, "/admin/users")).toBeNull();
  });
});
