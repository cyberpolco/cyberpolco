import { NextRequest, NextResponse } from "next/server";
import { applicationSchema } from "@/lib/validation/schemas";
import { addApplication } from "@/lib/db/applications";
import { getJobBySlug, getEffectiveJobStatus } from "@/lib/db/jobs";
import { sendEmail } from "@/lib/email";
import { renderTemplate } from "@/lib/email/templates";
import { escapeHtml } from "@/lib/email/escape-html";
import { privatePathname } from "@/lib/files/private-store";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { notifyStaffByPhone } from "@/lib/messaging/notify-staff";
import { reportProblem } from "@/lib/problems/report";

// The CV is uploaded straight from the browser to Blob storage (see
// lib/blob-client-upload.ts) before this route ever sees the request, so
// here we only need to check the resulting URL actually points at our own
// Blob store under the expected prefix, not at something an attacker typed in.
function isValidCvUrl(url: string): boolean {
  return privatePathname(url)?.startsWith("cvs/") ?? false;
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rate = await checkRateLimit(`apply:${ip}`, 5, 60_000);
  if (!rate.success) {
    return NextResponse.json(
      { error: "Too many requests. Please try again in a minute." },
      { status: 429 }
    );
  }

  const formData = await req.formData();
  const raw = Object.fromEntries(formData.entries());

  const parsed = applicationSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (parsed.data.website) {
    return NextResponse.json({ ok: true });
  }

  const job = await getJobBySlug(parsed.data.jobSlug);
  if (!job || getEffectiveJobStatus(job) !== "open") {
    return NextResponse.json({ error: "This position is no longer accepting applications." }, { status: 400 });
  }

  const captchaOk = await verifyTurnstileToken(parsed.data.turnstileToken, ip);
  if (!captchaOk) {
    return NextResponse.json({ error: "CAPTCHA verification failed. Please try again." }, { status: 400 });
  }

  const url = String(formData.get("cvUrl") || "");
  const fileName = String(formData.get("cvFileName") || "");
  if (!url || !fileName || !isValidCvUrl(url)) {
    return NextResponse.json({ error: "A CV file is required." }, { status: 400 });
  }

  const { jobSlug, jobTitle, firstName, lastName, middleName, email, phone, message, locale } = parsed.data;
  // Stored as one name, in the order of the form.
  const name = [firstName, lastName, middleName].filter(Boolean).join(" ");

  let application;
  try {
    application = await addApplication({
      jobSlug,
      jobTitle,
      name,
      email,
      phone,
      message: message || "",
      cvFileName: fileName,
      cvUrl: url,
      locale,
    });
  } catch (err) {
    console.error("Failed to save job application:", err);
    await reportProblem({
      key: "apply.save",
      severity: "daily",
      title: "A job application was lost",
      details: "It couldn't be saved. The candidate was asked to try again.",
      link: "/admin/applications",
    });
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }

  try {
    const { subject, html } = await renderTemplate("apply_ack", locale, {
      name: escapeHtml(name),
      jobTitle: escapeHtml(jobTitle),
    });
    await sendEmail({ to: email, subject, html });
  } catch (err) {
    console.error("Failed to send application acknowledgement email:", err);
    await reportProblem({
      key: "apply.ack",
      severity: "daily",
      title: "A candidate didn't get the application confirmation",
      details: "The application is saved. Only the automatic reply failed.",
      link: "/admin/applications",
    });
  }

  await notifyStaffByPhone(
    { roles: ["hr_recruiter"] },
    { template: "job_application_text", dedupeKey: `application:${application.id}`, vars: { jobTitle: job.fr.title } }
  );

  return NextResponse.json({ ok: true, id: application.id });
}
