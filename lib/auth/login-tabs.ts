import type { User } from "@/lib/db/users";

/** The tabs of the login page. One email can have an account behind each. */
export type LoginTab = "admin" | "client" | "student";

export function parseLoginTab(value: unknown): LoginTab {
  return value === "client" || value === "student" ? value : "admin";
}

// Any non-learner viewer counts as a client, so an older viewer account with
// no type set isn't locked out of every tab.
export function tabOfUser(user: Pick<User, "role" | "viewerType">): LoginTab {
  if (user.role !== "viewer") return "admin";
  return user.viewerType === "academy_student" ? "student" : "client";
}
