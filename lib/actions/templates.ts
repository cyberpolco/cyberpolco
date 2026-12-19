"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/rbac";
import { HR_FROM } from "@/lib/applications/stage-email";
import { saveTemplate } from "@/lib/db/templates";
import { TEMPLATE_REGISTRY, type TemplateKey } from "@/lib/email/template-registry";
import { sampleEmail } from "@/lib/email/sample-vars";
import { sendEmail } from "@/lib/email";
import { checkRateLimit } from "@/lib/rate-limit";

function field(formData: FormData, name: string): string {
  return String(formData.get(name) || "");
}

function isTemplateKey(value: string): value is TemplateKey {
  return value in TEMPLATE_REGISTRY;
}

export async function updateTemplateAction(formData: FormData) {
  const session = await requireRole(["super_admin", "hr_recruiter"]);

  const key = field(formData, "key");
  if (!isTemplateKey(key)) {
    throw new Error(`Unknown template key "${key}".`);
  }

  await saveTemplate(
    key,
    {
      fr: { subject: field(formData, "subject_fr"), body: field(formData, "body_fr") },
      en: { subject: field(formData, "subject_en"), body: field(formData, "body_en") },
    },
    session.userId
  );

  revalidatePath("/admin/templates");
  redirect("/admin/templates");
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// "Send me a test" on the template editor: sends the draft as it is in the
// form (saved or not), filled with sample values, through the real mail
// provider — so the result is exactly what a recipient's inbox shows.
export async function sendTemplateTestAction(
  formData: FormData
): Promise<{ ok: true; to: string } | { ok: false; message: string }> {
  const session = await requireRole(["super_admin", "hr_recruiter"]);
  if (!(await checkRateLimit(`template-test:${session.userId}`, 10, 10 * 60_000)).success) {
    return { ok: false, message: "Too many test emails — wait a few minutes and try again." };
  }

  const key = field(formData, "key");
  if (!isTemplateKey(key)) return { ok: false, message: "Unknown template." };
  const to = field(formData, "testTo").trim();
  if (!EMAIL_PATTERN.test(to)) return { ok: false, message: "Enter a valid email address to send the test to." };
  const locale = field(formData, "testLocale") === "fr" ? "fr" : "en";

  const { subject, body } = sampleEmail(
    key,
    {
      fr: { subject: field(formData, "subject_fr"), body: field(formData, "body_fr") },
      en: { subject: field(formData, "subject_en"), body: field(formData, "body_en") },
    },
    locale
  );
  try {
    // Hiring-stage emails go out from hr@, so the test shows that signature.
    await sendEmail({
      to,
      subject: `[TEST] ${subject}`,
      html: body,
      ...(key.startsWith("application_") ? { from: HR_FROM } : {}),
    });
  } catch (err) {
    console.error("Template test email failed:", err);
    return { ok: false, message: "The email provider refused the message. Check the address and try again." };
  }
  return { ok: true, to };
}
