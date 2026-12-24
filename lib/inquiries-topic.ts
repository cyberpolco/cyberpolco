import type { Role } from "@/lib/auth/roles";

/** What a contact-form message is about — chosen by the visitor. */
export const INQUIRY_TOPICS = ["general", "academy"] as const;
export type InquiryTopic = (typeof INQUIRY_TOPICS)[number];

/**
 * The only topic this role may see or act on, or undefined for no limit.
 * Teachers are limited to Academy inquiries. Who can open Inquiries at all is
 * decided separately, by requireRole and ROUTE_RULES.
 */
export function inquiryTopicLimit(role: Role): InquiryTopic | undefined {
  return role === "teacher" ? "academy" : undefined;
}
