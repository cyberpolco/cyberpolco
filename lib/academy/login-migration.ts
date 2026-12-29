import { getUsers, saveUser, type User } from "@/lib/db/users";
import { getAcademyEnrollmentById } from "@/lib/db/academy";
import { nextLoginId } from "@/lib/db/login-ids";
import { isLoginId } from "@/lib/content/login-id-format";
import { renderTemplate } from "@/lib/email/templates";
import { sendEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/email/escape-html";
import { BASE_URL } from "@/lib/seo";
import { reportProblem } from "@/lib/problems/report";
import { siteDay } from "@/lib/utils/date-format";

// Students created before self-registration signed in with their Student ID
// or personal email. The login page now only accepts a cpcac…@cyberpolco.com
// ID from students, so each of them is given one — numbered in the year they
// originally joined — keeps their current password, and is emailed the new
// ID at their personal email.

export function needsStudentLoginId(user: User): boolean {
  return user.viewerType === "academy_student" && !isLoginId("ac", user.email);
}

export async function getStudentsNeedingLoginId(): Promise<User[]> {
  return (await getUsers())
    .filter(needsStudentLoginId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

// Saves the new ID first, then emails it: a failed email leaves a working
// account whose ID can be resent (or read off the Users page), never an
// email announcing an ID that wasn't saved. Returns whether the email went.
export async function assignStudentLoginId(user: User): Promise<{ loginId: string; emailed: boolean }> {
  const loginId = await nextLoginId("ac", Number(siteDay(user.createdAt).slice(0, 4)));
  await saveUser({ ...user, email: loginId });

  try {
    const enrollment = user.linkedId ? await getAcademyEnrollmentById(user.linkedId) : undefined;
    if (!enrollment) return { loginId, emailed: false };
    const { subject, html } = await renderTemplate("academy_login_migrated", "fr", {
      name: escapeHtml(enrollment.studentName.split(" ")[0] || enrollment.studentName),
      loginId,
      loginUrl: `${BASE_URL}/admin/login`,
    });
    await sendEmail({ to: enrollment.email, subject, html });
    return { loginId, emailed: true };
  } catch (err) {
    console.error(`Failed to email new login ID to user ${user.id}:`, err);
    await reportProblem({
      key: `login.email:${loginId}`,
      severity: "urgent",
      title: "A student's new login ID couldn't be emailed",
      details: `Login ID ${loginId}. It already works: tell the student by hand.`,
      link: "/admin/users",
    });
    return { loginId, emailed: false };
  }
}

export async function migrateStudentLoginIds(): Promise<{ migrated: number; notEmailed: string[] }> {
  const notEmailed: string[] = [];
  let migrated = 0;
  for (const user of await getStudentsNeedingLoginId()) {
    const { loginId, emailed } = await assignStudentLoginId(user);
    migrated++;
    if (!emailed) notEmailed.push(loginId);
  }
  return { migrated, notEmailed };
}
