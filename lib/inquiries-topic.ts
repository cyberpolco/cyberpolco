import type { Role } from "@/lib/auth/roles";

/**
 * What a contact-form message is about — chosen by the visitor. One per
 * service, plus "academy" for people already dealing with the Academy.
 * "training" is separate because teachers can read "academy" messages, and
 * company training requests aren't for them. "general" covers other services
 * and everything else.
 */
export const INQUIRY_TOPICS = [
  "cybersecurity",
  "training",
  "software",
  "connectivity",
  "equipment",
  "general",
  "academy",
] as const;
export type InquiryTopic = (typeof INQUIRY_TOPICS)[number];

/** Names shown to the team, in the portal and in notification emails. */
export const INQUIRY_TOPIC_LABELS: Record<InquiryTopic, string> = {
  cybersecurity: "Cybersecurity",
  training: "Training & LMS",
  software: "Software & Design",
  connectivity: "Connectivity",
  equipment: "IT & Security Equipment",
  general: "Other services or question",
  academy: "Academy",
};

/** The topic preselected when a visitor comes from a service's page. */
const SERVICE_TOPICS: Record<string, InquiryTopic> = {
  cybersecurity: "cybersecurity",
  trainings: "training",
  "software-design": "software",
  "connectivity-solutions": "connectivity",
  "it-security-equipment": "equipment",
};

export function topicForService(slug: string): InquiryTopic {
  return SERVICE_TOPICS[slug] ?? "general";
}

export function isInquiryTopic(value: unknown): value is InquiryTopic {
  return INQUIRY_TOPICS.includes(value as InquiryTopic);
}

/**
 * The only topic this role may see or act on, or undefined for no limit.
 * Teachers are limited to Academy inquiries. Who can open Inquiries at all is
 * decided separately, by requireRole and ROUTE_RULES.
 */
export function inquiryTopicLimit(role: Role): InquiryTopic | undefined {
  return role === "teacher" ? "academy" : undefined;
}
