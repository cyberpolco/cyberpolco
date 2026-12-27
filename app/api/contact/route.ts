import { NextRequest, NextResponse } from "next/server";
import { contactSchema } from "@/lib/validation/schemas";
import { addInquiry } from "@/lib/db/inquiries";
import { sendEmail } from "@/lib/email";
import { renderTemplate } from "@/lib/email/templates";
import { escapeHtml } from "@/lib/email/escape-html";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { contactEmails } from "@/lib/content/company";
import { INQUIRY_TOPIC_LABELS, type InquiryTopic } from "@/lib/inquiries-topic";
import { notifyStaffByPhone } from "@/lib/messaging/notify-staff";
import { reportProblem } from "@/lib/problems/report";

// Every "Get in touch" message is copied to both team inboxes.
const INQUIRY_RECIPIENTS = [contactEmails.info, contactEmails.alt];

function renderInquiryNotification(fields: {
  name: string;
  email: string;
  company?: string;
  position?: string;
  subject: string;
  message: string;
  topic: InquiryTopic;
  locale: string;
}) {
  const rows: [string, string | undefined][] = [
    ["Name", fields.name],
    ["Email", fields.email],
    ["Company", fields.company],
    ["Position", fields.position],
    ["Language", fields.locale === "fr" ? "French" : "English"],
    ["About", INQUIRY_TOPIC_LABELS[fields.topic]],
    ["Subject", fields.subject],
  ];
  const table = rows
    .filter(([, v]) => v)
    .map(
      ([k, v]) =>
        `<tr><td style="padding:4px 12px 4px 0;color:#666;vertical-align:top">${k}</td><td style="padding:4px 0">${escapeHtml(v!)}</td></tr>`
    )
    .join("");
  return `<p>New message from the website contact form. Reply to this email to answer ${escapeHtml(fields.name)} directly.</p>
<table style="border-collapse:collapse;margin:16px 0">${table}</table>
<p style="white-space:pre-wrap;border-left:3px solid #ddd;padding-left:12px">${escapeHtml(fields.message)}</p>
<p style="color:#666;font-size:13px">Also saved in Admin → Inquiries.</p>`;
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rate = await checkRateLimit(`contact:${ip}`, 5, 60_000);
  if (!rate.success) {
    return NextResponse.json(
      { error: "Too many requests. Please try again in a minute." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  // Honeypot: bots that fill every field trip this. Silently pretend success.
  if (parsed.data.website) {
    return NextResponse.json({ ok: true });
  }

  const captchaOk = await verifyTurnstileToken(parsed.data.turnstileToken, ip);
  if (!captchaOk) {
    return NextResponse.json({ error: "CAPTCHA verification failed. Please try again." }, { status: 400 });
  }

  const { firstName, lastName, company, position, email, subject, message, topic, locale } = parsed.data;
  const name = `${firstName} ${lastName}`;

  let inquiry;
  try {
    inquiry = await addInquiry({ name, company, position, email, subject, message, topic });
  } catch (err) {
    console.error("Failed to save contact inquiry:", err);
    await reportProblem({
      key: "contact.save",
      severity: "daily",
      title: "A contact form message was lost",
      details: "It couldn't be saved. The visitor was asked to try again.",
      link: "/admin/inquiries",
    });
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }

  // Team copy first and independently — a failure here must not block the
  // visitor's acknowledgement (or vice versa); the inquiry is already saved.
  try {
    await sendEmail({
      to: INQUIRY_RECIPIENTS,
      replyTo: email,
      subject: `New inquiry: ${subject} — ${name}`,
      html: renderInquiryNotification({ name, email, company, position, subject, message, topic, locale }),
    });
  } catch (err) {
    console.error("Failed to send inquiry notification to the team:", err);
    await reportProblem({
      key: "contact.team",
      severity: "daily",
      title: "You weren't told about a new inquiry",
      details: "The message is saved, but the email to the team failed.",
      link: "/admin/inquiries",
    });
  }

  try {
    const { subject: emailSubject, html } = await renderTemplate("contact_ack", locale, {
      firstName: escapeHtml(firstName),
      subject: escapeHtml(subject),
    });
    await sendEmail({ to: email, subject: emailSubject, html });
  } catch (err) {
    console.error("Failed to send contact acknowledgement email:", err);
    await reportProblem({
      key: "contact.ack",
      severity: "daily",
      title: "A visitor didn't get the contact form confirmation",
      details: "Their message is saved. Only the automatic reply failed.",
      link: "/admin/inquiries",
    });
  }

  // The only inquiries teachers can open (lib/inquiries-topic.ts).
  if (topic === "academy") {
    await notifyStaffByPhone(
      { roles: ["teacher"] },
      { template: "academy_inquiry_text", dedupeKey: `inquiry:${inquiry.id}`, vars: {} }
    );
  }

  return NextResponse.json({ ok: true, id: inquiry.id });
}
