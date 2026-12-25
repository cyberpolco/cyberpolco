import { findUserByIdentifier } from "./credentials";
import { tabOfUser, type LoginTab } from "./login-tabs";
import { getUserByLinkedId, type User } from "@/lib/db/users";
import { getAcademyEnrollmentById, getAcademyEnrollments, getEnrollmentByStudentId } from "@/lib/db/academy";
import { getStarlinkClientById, getStarlinkClients } from "@/lib/db/starlink";
import { createPasswordResetToken } from "@/lib/db/password-resets";
import { renderTemplate } from "@/lib/email/templates";
import { sendEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/email/escape-html";
import { BASE_URL } from "@/lib/seo";
import { logActivity } from "@/lib/activity/log";

type Recipient = { user: User; email: string; name: string };

// Where a user's reset link goes: staff log in with their real mailbox, but
// a student/client's login ID (cpc…@cyberpolco.com) isn't one, so theirs
// goes to the personal email on their enrollment/client record instead.
async function recipientFor(user: User): Promise<Recipient | undefined> {
  if (user.viewerType === "academy_student" && user.linkedId) {
    const enrollment = await getAcademyEnrollmentById(user.linkedId);
    return enrollment ? { user, email: enrollment.email, name: enrollment.studentName } : undefined;
  }
  if (user.viewerType === "starlink_client" && user.linkedId) {
    const client = await getStarlinkClientById(user.linkedId);
    return client ? { user, email: client.email, name: client.name } : undefined;
  }
  return { user, email: user.email, name: user.name ?? user.email };
}

// Accepts anything someone might type: their login ID/staff email, Student
// or Client ID (all via findUserByIdentifier), or the personal email a
// student/client registered with. Someone with several accounts gets a link
// only for the tab they came from; with none there, for whichever they have.
async function findUsersForReset(identifier: string, tab: LoginTab): Promise<User[]> {
  const direct = await findUserByIdentifier(identifier, tab);
  if (direct && tabOfUser(direct) === tab) return [direct];

  const email = identifier.toLowerCase();
  const users = new Map<string, User>();
  const add = (user: User | undefined) => user && users.set(user.id, user);
  add(direct);

  const studentIds = new Set(
    (await getAcademyEnrollments()).filter((e) => e.email.toLowerCase() === email).map((e) => e.studentId)
  );
  for (const studentId of studentIds) {
    const linked = await getEnrollmentByStudentId(studentId);
    add(linked ? await getUserByLinkedId("academy_student", linked.id) : undefined);
  }

  for (const client of (await getStarlinkClients()).filter((c) => c.email.toLowerCase() === email)) {
    add(await getUserByLinkedId("starlink_client", client.id));
  }

  const all = [...users.values()];
  const onTab = all.filter((user) => tabOfUser(user) === tab);
  return onTab.length > 0 ? onTab : all;
}

// Deliberately returns nothing — the caller shows the same "if an account
// matches, we've sent a link" message either way, so the form can't be used
// to probe which emails/IDs have accounts.
export async function requestPasswordReset(identifier: string, tab: LoginTab): Promise<void> {
  const trimmed = identifier.trim();
  if (!trimmed) return;

  for (const user of await findUsersForReset(trimmed, tab)) {
    const recipient = await recipientFor(user);
    if (!recipient) continue;
    const token = await createPasswordResetToken(user.id);
    const { subject, html } = await renderTemplate("password_reset", "en", {
      name: escapeHtml(recipient.name),
      resetUrl: `${BASE_URL}/admin/reset-password?token=${encodeURIComponent(token)}`,
    });
    await sendEmail({ to: recipient.email, subject, html });
    // Whoever typed the identifier, not necessarily the account's owner.
    await logActivity(null, "password.reset_requested", { target: user.email, targetId: user.id });
  }
}
