import type { TemplateKey } from "./template-registry";

// Made-up values for the template preview and "Send me a test" on
// /admin/templates. Every {{variable}} any template uses should be here.
export const SAMPLE_VARS: Record<string, string> = {
  firstName: "Ada",
  name: "Ada Mbuyi",
  subject: "Starlink installation",
  jobTitle: "Network Engineer",
  clientName: "Ada Mbuyi",
  clientId: "STK-0007",
  siteName: "Mbujimayi HQ",
  studentName: "Ada Mbuyi",
  studentId: "CPC26J18M003",
  category: "Paiement ou facture",
  expiryDate: "12-12-2026",
  payerName: "Ada Mbuyi",
  receiptNumber: "CPC-R-000123",
  productLabel: "Cyber Security Basics (Self-paced)",
  amount: "$60.00",
  loginId: "cpcac00726@cyberpolco.com",
  tempPassword: "Hq7mPz3kRt9a",
  loginUrl: "https://www.cyberpolco.com/admin/login",
  resetUrl: "https://www.cyberpolco.com/admin/forgot-password",
  donateUrl: "https://www.cyberpolco.com/en/donate",
  donorName: "Ada Mbuyi",
  donorEmail: "ada@example.com",
  donorPhone: "+243828117710",
  donorMessage: "Keep up the great work!",
  wallChoice: "Yes — shown as \"Ada M.\"",
  confirmUrl: "https://www.cyberpolco.com/en/articles/subscribe/confirm?token=sample",
  articleTitle: "VPNs explained",
  articleExcerpt: "What a VPN does, what it doesn't, and when you actually need one.",
  articleUrl: "https://www.cyberpolco.com/en/articles/vpns-explained",
  unsubscribeUrl: "https://www.cyberpolco.com/en/articles/unsubscribe?token=sample",
  interviewDate: "Monday, 11 January 2027",
  interviewTime: "10:00 (Kinshasa Time, UTC+1)",
  interviewFormat: "Online (video call)",
  interviewLocation: '<a href="https://meet.google.com/abc-defg-hij">https://meet.google.com/abc-defg-hij</a>',
  compensation: "800 USD per month",
  startDate: "Monday, 1 February 2027",
  respondBy: "Friday, 22 January 2027",
  startTime: "08:30 (Kinshasa Time, UTC+1)",
  reportLocation: "Cyber PolCo office, Mbujimayi",
  message: "<p>Please bring a copy of your ID and your diplomas.</p>",
  invoiceNumber: "INV-CPC-SL-26000",
  invoiceSummary: "Starlink subscription — Head office (18 December 2026 – 17 January 2027)",
  dueDate: "21 December 2026",
  courseTitle: "Introduction to Cybersecurity",
  certificateNumber: "CPC-CERT-26-7K4QX9",
  certificateUrl: "https://www.cyberpolco.com/admin/academy/my-courses",
  payUrl: "https://www.cyberpolco.com/admin/login",
};

function fill(text: string): string {
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, n: string) => SAMPLE_VARS[n] ?? `{{${n}}}`);
}

type Draft = { fr: { subject: string; body: string }; en: { subject: string; body: string } };

/**
 * The subject and body a draft would send, filled with sample values. The
 * Starlink reminder goes out as one bilingual email (French, then English),
 * like renderBilingualTemplate.
 */
export function sampleEmail(key: TemplateKey, draft: Draft, locale: "fr" | "en"): { subject: string; body: string } {
  if (key === "starlink_reminder") {
    return { subject: fill(draft.fr.subject), body: `${fill(draft.fr.body)}<hr />${fill(draft.en.body)}` };
  }
  return { subject: fill(draft[locale].subject), body: fill(draft[locale].body) };
}
