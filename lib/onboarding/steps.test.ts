import { describe, expect, it } from "vitest";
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
      for (const { title, page, menu, section } of steps) {
        // What to point at only shows once its page is open.
        if (menu || section) expect(page, title).toBeDefined();
        for (const href of [page, menu, section]) {
          if (href?.startsWith("/")) expect(isRouteAllowed(href, account.role), href).toBe(true);
        }
      }
    }
  });

  it("points at the same things in both languages", () => {
    for (const viewerType of ["academy_student", "starlink_client"] as const) {
      const targets = (locale: "en" | "fr") =>
        walkthroughSteps({ role: "viewer", viewerType }, locale).map(({ page, menu, section }) => [page, menu, section]);
      expect(targets("fr")).toEqual(targets("en"));
    }
  });
});
