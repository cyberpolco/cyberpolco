import crypto from "crypto";
import bcrypt from "bcryptjs";
import {
  claimAcademyApplicationForActivation,
  setAcademyApplicationStatus,
  type AcademyApplication,
  type AcademyApplicationStatus,
} from "@/lib/db/academy-applications";
import {
  getEnrollmentByStudentId,
  getEnrollmentsByStudentId,
  getNextStudentId,
  saveAcademyEnrollment,
} from "@/lib/db/academy";
import { nextLoginId } from "@/lib/db/login-ids";
import { getUserById, saveUser, updateUserPassword } from "@/lib/db/users";
import { renderTemplate } from "@/lib/email/templates";
import { sendEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/email/escape-html";
import { BASE_URL } from "@/lib/seo";

// No 0/O/1/l/I — the password is typed by hand from an email, often on a phone.
const TEMP_PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const TEMP_PASSWORD_LENGTH = 12;

export function generateTempPassword(): string {
  return Array.from(
    { length: TEMP_PASSWORD_LENGTH },
    () => TEMP_PASSWORD_ALPHABET[crypto.randomInt(TEMP_PASSWORD_ALPHABET.length)]
  ).join("");
}

// Which statuses each trigger may activate from. A payment can rescue a
// previously-failed attempt (the applicant retried); a super_admin can also
// approve one that's stuck in "paid" because activation itself errored.
const PAYMENT_ACTIVATABLE: AcademyApplicationStatus[] = ["pending_payment", "payment_failed"];
const MANUAL_ACTIVATABLE: AcademyApplicationStatus[] = ["pending_payment", "payment_failed", "paid"];

export async function activateAcademyApplicationFromPayment(applicationId: string): Promise<void> {
  const application = await claimAcademyApplicationForActivation(applicationId, PAYMENT_ACTIVATABLE);
  if (application) await activate(application, null);
}

export async function approveAcademyApplicationManually(
  applicationId: string,
  actor: { userId: string },
  note: string | null
): Promise<boolean> {
  const application = await claimAcademyApplicationForActivation(applicationId, MANUAL_ACTIVATABLE);
  if (!application) return false;
  await setAcademyApplicationStatus(application.id, "paid", {
    reviewedBy: actor.userId,
    reviewedAt: new Date().toISOString(),
    reviewNote: note,
  });
  await activate(application, actor.userId);
  return true;
}

// Each step records its result on the application before moving on, so if
// one fails partway (and the application stays "paid"), re-running it picks
// up where it left off instead of minting a second Student ID or login.
async function activate(application: AcademyApplication, actorId: string | null): Promise<void> {
  let studentId = application.studentId;
  if (!studentId) {
    studentId = await getNextStudentId(application.firstName, application.lastName);
    await setAcademyApplicationStatus(application.id, "paid", { studentId });
  }

  const studentName = `${application.firstName} ${application.lastName}`.trim();
  const existing = await getEnrollmentsByStudentId(studentId);
  const enrolledCourseIds = new Set(existing.map((e) => e.courseId));
  for (const courseId of application.courseIds) {
    if (enrolledCourseIds.has(courseId)) continue;
    await saveAcademyEnrollment({
      id: crypto.randomUUID(),
      studentId,
      studentName,
      email: application.email,
      phone: application.phone,
      courseId,
      completedLessonIds: [],
      certificateIssued: false,
      certificateFileUrl: null,
      feePaid: false,
      feePaidAt: null,
      learningMode: null,
      lessonAvailability: {},
      createdAt: new Date().toISOString(),
      createdBy: actorId,
    });
  }

  if (!application.userId) {
    // Linked to whichever row getEnrollmentByStudentId resolves, so signing
    // in with the Student ID (lib/auth/credentials.ts) finds this account too.
    const linked = await getEnrollmentByStudentId(studentId);
    if (!linked) throw new Error(`Application ${application.id} has no enrollment to link a login to.`);

    const tempPassword = generateTempPassword();
    const userId = crypto.randomUUID();
    const loginId = await nextLoginId("ac");
    await saveUser({
      id: userId,
      email: loginId,
      passwordHash: await bcrypt.hash(tempPassword, 10),
      role: "viewer",
      name: studentName,
      mustChangePassword: true,
      createdAt: new Date().toISOString(),
      createdBy: actorId,
      lastLoginAt: null,
      viewerType: "academy_student",
      linkedId: linked.id,
      phone: null,
      phoneUpdatedAt: null,
    });
    await setAcademyApplicationStatus(application.id, "paid", { userId });

    // The account exists either way; a failed email is recoverable with
    // "Resend login details" on the admin Applications page.
    try {
      await sendCredentialsEmail(application, loginId, tempPassword);
    } catch (err) {
      console.error(`Failed to email login details for application ${application.id}:`, err);
    }
  }

  await setAcademyApplicationStatus(application.id, "completed");
}

async function sendCredentialsEmail(application: AcademyApplication, loginId: string, tempPassword: string) {
  const { subject, html } = await renderTemplate("academy_account_ready", application.locale, {
    name: escapeHtml(application.firstName),
    loginId,
    tempPassword,
    loginUrl: `${BASE_URL}/admin/login`,
  });
  await sendEmail({ to: application.email, subject, html });
}

// Issues a fresh temporary password (the old one was only ever stored
// hashed, so it can't be re-sent) and emails it with the login ID again.
export async function resendAcademyCredentials(application: AcademyApplication): Promise<boolean> {
  if (!application.userId) return false;
  const user = await getUserById(application.userId);
  if (!user) return false;

  const tempPassword = generateTempPassword();
  await updateUserPassword(user.id, await bcrypt.hash(tempPassword, 10), true);
  await sendCredentialsEmail(application, user.email, tempPassword);
  return true;
}
