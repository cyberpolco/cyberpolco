import { z } from "zod";
import { INQUIRY_TOPICS } from "@/lib/inquiries-topic";

// Free/personal webmail providers — the contact form requires a work email.
export const FREE_EMAIL_DOMAINS = [
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
  "yahoo.com",
  "yahoo.co.uk",
  "ymail.com",
];

export function isFreeEmailDomain(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@")[1] ?? "";
  return FREE_EMAIL_DOMAINS.includes(domain);
}

export const contactSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  company: z.string().trim().min(1, "Company is required").max(160),
  position: z.string().trim().min(1, "Position is required").max(160),
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .max(200)
    .refine((v) => !isFreeEmailDomain(v), "Please use your work email address"),
  subject: z.string().trim().min(2, "Subject is too short").max(200),
  message: z.string().trim().min(10, "Message is too short").max(5000),
  // The form always sends a choice ("" is rejected); a request without the
  // field at all counts as general, so it never reaches teachers by mistake.
  topic: z.enum(INQUIRY_TOPICS).optional().default("general"),
  // Honeypot field — must stay empty. Bots that fill every field trip this.
  website: z.string().max(0).optional().default(""),
  turnstileToken: z.string().optional().default(""),
  locale: z.enum(["fr", "en"]).optional().default("fr"),
});

export type ContactInput = z.infer<typeof contactSchema>;

// Sign-up for "email me when a new article is published". Any address is
// fine here (unlike the contact form's work-email rule).
export const articleSubscribeSchema = z.object({
  email: z.string().trim().email().max(200),
  // Honeypot — a filled value is answered as a success and dropped.
  website: z.string().max(200).optional().default(""),
  turnstileToken: z.string().optional().default(""),
  locale: z.enum(["fr", "en"]).optional().default("fr"),
});

export const applicationSchema = z.object({
  jobSlug: z.string().min(1),
  jobTitle: z.string().min(1),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().min(5).max(40),
  message: z.string().trim().max(5000).optional().default(""),
  website: z.string().max(0).optional().default(""),
  turnstileToken: z.string().optional().default(""),
  locale: z.enum(["fr", "en"]).optional().default("fr"),
});

export type ApplicationInput = z.infer<typeof applicationSchema>;

export const ALLOWED_CV_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
export const MAX_CV_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export const ALLOWED_LESSON_MATERIAL_TYPES = [
  "application/pdf",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
];
export const MAX_LESSON_MATERIAL_SIZE_BYTES = 20 * 1024 * 1024; // 20MB

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export const ALLOWED_RECEIPT_TYPES = ["application/pdf"];
export const MAX_RECEIPT_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
