import type { ViewerType } from "@/lib/db/users";

export type Role =
  | "super_admin"
  | "content_editor"
  | "hr_recruiter"
  | "technician"
  | "teacher"
  | "viewer";

export const ROLES: Role[] = [
  "super_admin",
  "content_editor",
  "hr_recruiter",
  "technician",
  "teacher",
  "viewer",
];

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  content_editor: "Content Editor",
  hr_recruiter: "HR / Recruiter",
  technician: "Technician",
  teacher: "Teacher",
  viewer: "Student/Client",
};

/** Learners and Starlink clients share the "viewer" role, but staff see which one it is. */
export const VIEWER_TYPE_LABELS: Record<ViewerType, string> = {
  academy_student: "Student",
  starlink_client: "Client",
};

export function roleLabel(account: { role: Role; viewerType?: ViewerType | null }): string {
  return account.role === "viewer" && account.viewerType
    ? VIEWER_TYPE_LABELS[account.viewerType]
    : ROLE_LABELS[account.role];
}

const ALL_ROLES: Role[] = ROLES;

type RouteRule = { prefix: string; roles: Role[] };

const ROUTE_RULES: RouteRule[] = [
  { prefix: "/admin/dashboard", roles: ALL_ROLES },
  { prefix: "/admin/change-password", roles: ALL_ROLES },
  { prefix: "/admin/terms", roles: ["viewer"] },
  { prefix: "/admin/security-policy", roles: ALL_ROLES.filter((role) => role !== "viewer") },
  { prefix: "/admin/my-profile", roles: ["technician", "hr_recruiter", "content_editor"] },
  { prefix: "/admin/whatsapp", roles: ["super_admin"] },
  { prefix: "/admin/articles", roles: ["super_admin", "content_editor"] },
  // Content, Services, Footer, and Settings all live under one CMS section.
  { prefix: "/admin/cms", roles: ["super_admin", "content_editor"] },
  { prefix: "/admin/jobs", roles: ["super_admin", "hr_recruiter"] },
  // hr_recruiter can view/manage applications here too, but not delete —
  // enforced in lib/actions/applications.ts, same pattern as inquiries below.
  { prefix: "/admin/applications", roles: ["super_admin", "hr_recruiter"] },
  // technician/teacher can view/mark-read here too, but not delete —
  // enforced in lib/actions/inquiries.ts, same pattern as Starlink/Academy below.
  // Teachers only get Academy inquiries (lib/inquiries-topic.ts).
  { prefix: "/admin/inquiries", roles: ["super_admin", "hr_recruiter", "technician", "teacher"] },
  // Technicians only get Starlink clients' reports (lib/reports/rules.ts).
  { prefix: "/admin/reports", roles: ["super_admin", "technician"] },
  { prefix: "/admin/report-issue", roles: ["viewer"] },
  { prefix: "/admin/users", roles: ["super_admin"] },
  { prefix: "/admin/activity-log", roles: ["super_admin"] },
  // Donor contact details and wall moderation — matches requireRole in
  // app/admin/donations/page.tsx.
  { prefix: "/admin/donations", roles: ["super_admin"] },
  // Matches the page-level requireRole in app/admin/financial-transactions/page.tsx.
  { prefix: "/admin/financial-transactions", roles: ["super_admin", "technician", "teacher"] },
  // Technician/teacher can create and edit here, but not delete or approve —
  // that finer-grained distinction is enforced in the Server Actions
  // themselves (lib/actions/starlink.ts, lib/actions/academy.ts), not here.
  // "viewer" here is for the starlink_client self-service portal
  // (my-info/speed-test) — those pages check session.viewerType
  // themselves; the technician/admin management pages under this prefix
  // still gate to super_admin/technician individually, unaffected.
  { prefix: "/admin/starlink", roles: ["super_admin", "technician", "viewer"] },
  // "viewer" here is for the academy_student self-service portal
  // (my-courses/progress/profile) — those pages check session.viewerType
  // themselves; the teacher/admin pages under this prefix still gate to
  // super_admin/teacher individually, unaffected by this broader rule.
  { prefix: "/admin/academy", roles: ["super_admin", "teacher", "viewer"] },
  { prefix: "/admin/pending-changes", roles: ["super_admin"] },
  { prefix: "/admin/templates", roles: ["super_admin", "hr_recruiter"] },
  // Status view for whoever can submit a change into the queue above — see
  // their own submissions' approved/rejected outcome and any review note.
  { prefix: "/admin/my-submissions", roles: ["content_editor", "technician", "teacher", "hr_recruiter"] },
];

/**
 * Unlisted /admin/* routes default-deny — every real route above must be
 * listed explicitly rather than relying on a permissive fallback.
 */
export function isRouteAllowed(pathname: string, role: Role): boolean {
  const rule = ROUTE_RULES.find(
    (r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`)
  );
  if (!rule) return false;
  return rule.roles.includes(role);
}
