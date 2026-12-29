import crypto from "crypto";
import { clearLoginAttempts } from "@/lib/auth/login-lockout";
import { hashPassword } from "@/lib/auth/password";
import {
  claimAcademyApplicationForActivation,
  setAcademyApplicationStatus,
  type AcademyApplication,
  type AcademyApplicationStatus,
} from "@/lib/db/academy-applications";
import {
  getAcademyCourseById,
  getEnrollmentByStudentId,
  getEnrollmentsByStudentId,
  getNextStudentId,
  saveAcademyEnrollment,
} from "@/lib/db/academy";
import { possibleTeachers } from "@/lib/certificates/teacher";
import { getIntakeById } from "@/lib/db/intakes";
import { todayIso } from "@/lib/starlink/billing";
import { nextLoginId } from "@/lib/db/login-ids";
import { saveLearnerProfile } from "@/lib/db/learner-profiles";
import { creditReferral } from "@/lib/db/referrals";
import { getUserById, saveUser, updateUserPassword } from "@/lib/db/users";
import { renderTemplate } from "@/lib/email/templates";
import { sendEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/email/escape-html";
import { BASE_URL } from "@/lib/seo";
import { issueRegistrationReceipt, type IssuedReceipt } from "@/lib/receipts/generate";
import { getReceiptsForReference } from "@/lib/db/receipts";
import { mergePdfs } from "@/lib/receipts/pdf-kit";
import { buildRegistrationProofPdf } from "./registration-proof";
import type { DepositTransaction } from "@/lib/pawapay/reconcile";
import { grantPhoneConsentFromRegistration } from "@/lib/db/phone-consents";
import { notifyByPhone } from "@/lib/messaging/notify";
import { canonicalPhone } from "@/lib/validation/phone";
import { reportProblem } from "@/lib/problems/report";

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

export async function activateAcademyApplicationFromPayment(
  applicationId: string,
  transaction: DepositTransaction
): Promise<void> {
  const application = await claimAcademyApplicationForActivation(applicationId, PAYMENT_ACTIVATABLE);
  if (application) await activate(application, null, transaction);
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
  await activate(application, actor.userId, null);
  return true;
}

// Each step records its result on the application before moving on, so if
// one fails partway (and the application stays "paid"), re-running it picks
// up where it left off instead of minting a second Student ID or login.
async function activate(
  application: AcademyApplication,
  actorId: string | null,
  transaction: DepositTransaction | null
): Promise<void> {
  let studentId = application.studentId;
  if (!studentId) {
    studentId = await getNextStudentId(application.firstName, application.lastName);
    await setAcademyApplicationStatus(application.id, "paid", { studentId });
  }

  const studentName = `${application.firstName} ${application.lastName}`.trim();
  // From a teacher's registration link; dropped if they stopped teaching since.
  const linkTeacher = application.teacherId ? await getUserById(application.teacherId) : undefined;
  const teacherId = linkTeacher && possibleTeachers([linkTeacher]).length > 0 ? linkTeacher.id : null;

  const existing = await getEnrollmentsByStudentId(studentId);
  const enrolledCourseIds = new Set(existing.map((e) => e.courseId));
  for (const courseId of application.courseIds) {
    if (enrolledCourseIds.has(courseId)) continue;
    // Dropped if it was deleted or ended since: they pick another when paying.
    const picked = application.intakeIds[courseId] ? await getIntakeById(application.intakeIds[courseId]) : undefined;
    const intake = picked && picked.courseId === courseId && todayIso() <= picked.endDate ? picked : undefined;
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
      feePaidBy: null,
      learningMode: null,
      lessonAvailability: {},
      testReopenings: {},
      // A teacher's own link comes before the intake's teacher.
      teacherId: teacherId ?? intake?.teacherId ?? null,
      intakeId: intake?.id ?? null,
      createdAt: new Date().toISOString(),
      createdBy: actorId,
    });
  }

  // Never blocks a paid activation: the answers stay on the application too.
  if (Object.keys(application.answers).length > 0) {
    try {
      await saveLearnerProfile(studentId, application.answers);
    } catch (err) {
      console.error(`Failed to save learner profile for application ${application.id}:`, err);
      await reportProblem({
        key: `profile.save:${application.id}`,
        severity: "daily",
        title: "A student's registration answers weren't copied to their profile",
        details: `Student ID ${studentId}. The answers are still on the application.`,
        link: "/admin/academy/applications",
      });
    }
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
      passwordHash: await hashPassword(tempPassword),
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
      policyVersion: application.termsVersion,
      policyAgreedAt: application.termsAgreedAt,
    });
    await setAcademyApplicationStatus(application.id, "paid", { userId });

    // The first email carries one PDF: proof of registration + the fee
    // receipt. If the receipt can't be issued here, the email still goes
    // out with the proof alone, and for a PawaPay deposit
    // generateReceiptForDeposit then sends the receipt separately.
    let receipt: IssuedReceipt | undefined;
    try {
      receipt = await issueRegistrationReceipt(application, transaction);
    } catch (err) {
      console.error(`Failed to issue registration receipt for application ${application.id}:`, err);
      // For a mobile money payment, applyDepositOutcome tries once more.
      if (!transaction) {
        await reportProblem({
          key: `receipt.failed:${application.id}`,
          severity: "urgent",
          title: "A registration receipt couldn't be created",
          details: `Student ID ${studentId}, paid in cash. The account was created; the receipt is missing.`,
          link: "/admin/academy/applications",
        });
      }
    }

    const phone = application.whatsappOptIn ? canonicalPhone(application.phone) : undefined;
    if (phone) {
      try {
        await grantPhoneConsentFromRegistration(phone, application.locale);
      } catch (err) {
        console.error(`Failed to save WhatsApp choice for application ${application.id}:`, err);
      }
    }

    // The account exists either way; a failed email is recoverable with
    // "Resend login details" on the admin Applications page.
    try {
      await sendLearnerAccountEmail(learnerFromApplication(application, studentId), loginId, tempPassword, receipt);
      // Only once the email is out: the message says the login details are in it.
      await notifyByPhone({
        phone: application.phone,
        template: "academy_account_ready_text",
        dedupeKey: `account:${application.id}`,
        vars: { name: application.firstName },
      });
    } catch (err) {
      console.error(`Failed to email login details for application ${application.id}:`, err);
      await reportProblem({
        key: `login.email:${studentId}`,
        severity: "urgent",
        title: "Login details couldn't be emailed to a new student",
        details: `Student ID ${studentId}. The account exists: use "Resend login details" on their application.`,
        link: "/admin/academy/applications",
      });
    }
  }

  // Refer-a-friend: the friend's account now exists, so credit whoever
  // referred them. Idempotent per application, and never allowed to block
  // the activation itself.
  if (application.referralCode) {
    try {
      await creditReferral({
        code: application.referralCode,
        referredApplicationId: application.id,
        referredStudentId: studentId,
      });
    } catch (err) {
      console.error(`Failed to credit referral for application ${application.id}:`, err);
      await reportProblem({
        key: `referral.credit:${application.id}`,
        severity: "daily",
        title: "A refer-a-friend discount wasn't credited",
        details: `The friend's Student ID is ${studentId}. Whoever referred them may be missing their discount.`,
        link: "/admin/academy/applications",
      });
    }
  }

  await setAcademyApplicationStatus(application.id, "completed");
}

// Who the "account ready" email and its PDF are about — built from an
// application, or (staff-created logins) from an enrollment.
export type LearnerForEmail = {
  locale: "fr" | "en";
  firstName: string;
  fullName: string;
  email: string;
  phone: string;
  studentId: string;
  courseIds: string[];
  registeredAt: Date;
};

function learnerFromApplication(application: AcademyApplication, studentId: string): LearnerForEmail {
  return {
    locale: application.locale,
    firstName: application.firstName,
    fullName: `${application.firstName} ${application.lastName}`.trim(),
    email: application.email,
    phone: application.phone,
    studentId,
    courseIds: application.courseIds,
    registeredAt: new Date(application.reviewedAt ?? application.updatedAt),
  };
}

// Proof of registration (page 1) followed by the fee receipt (page 2), or
// the proof alone when there's no receipt. Any failure here only costs the
// attachment, never the login email itself.
async function registrationPdfAttachment(
  learner: LearnerForEmail,
  loginId: string,
  receipt: IssuedReceipt | undefined
): Promise<{ filename: string; content: string } | undefined> {
  try {
    const courses = await Promise.all(learner.courseIds.map((id) => getAcademyCourseById(id)));
    const proof = await buildRegistrationProofPdf({
      locale: learner.locale,
      studentName: learner.fullName,
      email: learner.email,
      phone: learner.phone,
      studentId: learner.studentId,
      loginId,
      courseTitles: courses.flatMap((c) => (c ? [c[learner.locale].title] : [])),
      registeredAt: learner.registeredAt,
      receiptNumber: receipt?.receiptNumber ?? null,
    });
    const title = learner.locale === "fr" ? "Inscription" : "Registration";
    const pdf = receipt ? await mergePdfs([proof, receipt.pdfBytes], `${title} ${learner.studentId}`) : proof;
    return { filename: `CyberPolCo-${title}-${learner.studentId}.pdf`, content: Buffer.from(pdf).toString("base64") };
  } catch (err) {
    console.error(`Failed to build registration PDF for student ${learner.studentId}:`, err);
    return undefined;
  }
}

// The learner's first email: login ID + temporary password, with the
// proof-of-registration/receipt PDF attached.
export async function sendLearnerAccountEmail(
  learner: LearnerForEmail,
  loginId: string,
  tempPassword: string,
  receipt: IssuedReceipt | undefined
): Promise<void> {
  const { subject, html } = await renderTemplate("academy_account_ready", learner.locale, {
    name: escapeHtml(learner.firstName),
    loginId,
    tempPassword,
    loginUrl: `${BASE_URL}/admin/login`,
  });
  const attachment = await registrationPdfAttachment(learner, loginId, receipt);
  await sendEmail({ to: learner.email, subject, html, attachments: attachment ? [attachment] : undefined });
}

// Issues a fresh temporary password (the old one was only ever stored
// hashed, so it can't be re-sent) and emails it with the login ID again,
// with the same PDF as the first email (re-using the receipt already issued).
export async function resendAcademyCredentials(application: AcademyApplication): Promise<boolean> {
  if (!application.userId || !application.studentId) return false;
  const user = await getUserById(application.userId);
  if (!user) return false;

  const tempPassword = generateTempPassword();
  await updateUserPassword(user.id, await hashPassword(tempPassword), true);
  await clearLoginAttempts(user.id);

  const hasReceipt = (await getReceiptsForReference("academy_registration", application.id)).some(
    (r) => r.source === "auto_generated"
  );
  let receipt: IssuedReceipt | undefined;
  try {
    receipt = hasReceipt ? await issueRegistrationReceipt(application, null) : undefined;
  } catch (err) {
    console.error(`Failed to load registration receipt for application ${application.id}:`, err);
  }
  await sendLearnerAccountEmail(learnerFromApplication(application, application.studentId), user.email, tempPassword, receipt);
  return true;
}
