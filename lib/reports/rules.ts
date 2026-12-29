import type { Role } from "@/lib/auth/roles";

export type ReporterType = "student" | "client";

/** What a report can be about. Labels are in portal-messages.ts (`reports.categories`). */
export const REPORT_CATEGORIES = {
  student: ["login", "lesson", "test", "payment", "other"],
  client: ["connection", "payment", "account", "other"],
} as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[ReporterType][number];

export const REPORT_STATUSES = ["new", "in_progress", "resolved"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const MIN_MESSAGE = 10;
export const MAX_MESSAGE = 1000;
/** Also the limit of the private note. */
export const MAX_ANSWER = 500;
/** Unresolved reports one person can have at once. */
export const MAX_OPEN = 5;
export const MAX_PER_HOUR = 5;

/** Whose reports this role handles: students' ones are for super admins only. */
export function reporterTypesFor(role: Role): ReporterType[] {
  if (role === "super_admin") return ["student", "client"];
  return role === "technician" ? ["client"] : [];
}

export type ReportError = "category" | "subject" | "short" | "long" | "tooMany" | "tooFast" | "failed";

/** `subjects` are the person's own kits or courses: anything else is refused. */
export function checkReport(
  type: ReporterType,
  input: { category: string; subjectId: string; message: string },
  subjects: { id: string }[]
): ReportError | null {
  if (!(REPORT_CATEGORIES[type] as readonly string[]).includes(input.category)) return "category";
  if (input.subjectId ? !subjects.some((s) => s.id === input.subjectId) : input.category === "connection" && subjects.length > 0) {
    return "subject";
  }
  if (input.message.length < MIN_MESSAGE) return "short";
  if (input.message.length > MAX_MESSAGE) return "long";
  return null;
}
