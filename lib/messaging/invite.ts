import { getAcademyEnrollments } from "@/lib/db/academy";
import { getRegistrationLocale } from "@/lib/db/academy-applications";
import { claimPhoneInvitation, getAskedPhones, releasePhoneInvitation } from "@/lib/db/phone-consents";
import { getStarlinkClients } from "@/lib/db/starlink";
import { getUsers } from "@/lib/db/users";
import { sendEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/email/escape-html";
import { renderTemplate } from "@/lib/email/templates";
import { BASE_URL } from "@/lib/seo";
import { effectiveNumbers } from "./own-numbers";

type Invitee = { phone: string; name: string; email: string; locale: "fr" | "en" };

// The email provider allows about two a second.
const PAUSE_MS = 600;
// Keeps one click well inside the time limit; click again for the rest.
const MAX_PER_CLICK = 60;

/** Clients and students with a login and a usable number who were never asked. */
export async function getWhatsappInvitees(): Promise<Invitee[]> {
  const [users, clients, enrollments, asked] = await Promise.all([
    getUsers(),
    getStarlinkClients(),
    getAcademyEnrollments(),
    getAskedPhones(),
  ]);
  const clientById = new Map(clients.map((c) => [c.id, c]));
  const enrollmentById = new Map(enrollments.map((e) => [e.id, e]));

  const byPhone = new Map<string, Invitee>();
  for (const user of users) {
    if (user.role !== "viewer" || !user.linkedId) continue;
    const client = user.viewerType === "starlink_client" ? clientById.get(user.linkedId) : undefined;
    const student = user.viewerType === "academy_student" ? enrollmentById.get(user.linkedId) : undefined;
    const phone = effectiveNumbers(user, client?.phone ?? student?.phone).whatsapp;
    const email = client?.email ?? student?.email;
    if (!phone || !email || asked.has(phone) || byPhone.has(phone)) continue;
    byPhone.set(phone, {
      phone,
      email,
      name: client?.name ?? student?.studentName ?? "",
      locale: client?.locale ?? (student && (await getRegistrationLocale(student.studentId))) ?? "fr",
    });
  }
  return [...byPhone.values()];
}

export async function inviteToWhatsapp(): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;
  for (const invitee of (await getWhatsappInvitees()).slice(0, MAX_PER_CLICK)) {
    // First, so two clicks can't email the same person twice.
    if (!(await claimPhoneInvitation(invitee.phone, invitee.locale))) continue;
    if (sent + failed > 0) await new Promise((r) => setTimeout(r, PAUSE_MS));
    try {
      const { subject, html } = await renderTemplate("whatsapp_invite", invitee.locale, {
        name: escapeHtml(invitee.name),
        loginUrl: `${BASE_URL}/admin/login`,
      });
      await sendEmail({ to: invitee.email, subject, html });
      sent++;
    } catch (err) {
      console.error("Failed to send a WhatsApp invitation:", err);
      await releasePhoneInvitation(invitee.phone);
      failed++;
    }
  }
  return { sent, failed };
}
