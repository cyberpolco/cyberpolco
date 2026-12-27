"use server";

import crypto from "crypto";
import { headers } from "next/headers";
import { z } from "zod";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { PHONE_REGEX } from "@/lib/validation/phone";
import { getAcademyCourses, hasEnrollmentWithEmail } from "@/lib/db/academy";
import { getIntakes } from "@/lib/db/intakes";
import { answerIntakeQuestion, intakeQuestion } from "@/lib/academy/intakes";
import { todayIso } from "@/lib/starlink/billing";
import { getSettings } from "@/lib/db/settings";
import {
  createAcademyApplication,
  getAcademyApplicationByToken,
  getOpenAcademyApplicationByEmail,
  updateAcademyApplicationDetails,
  setAcademyApplicationStatus,
  type AcademyApplication,
  type AcademyApplicationStatus,
} from "@/lib/db/academy-applications";
import { getPawaPayTransactionsForReference, IN_PROGRESS_STATUSES } from "@/lib/db/payments";
import { startMobileMoneyDeposit, refreshDepositStatus, type DepositFailure } from "@/lib/pawapay/deposit";
import { parseRegistrationAnswers } from "@/lib/academy/registration-questions";
import { isKnownReferralCode } from "@/lib/db/referrals";
import { TERMS_VERSION } from "@/lib/policy/agreement";
import { getTeacherByCode } from "@/lib/db/teacher-links";

// Everything a public registration action can fail with, as codes the
// bilingual form translates (messages.academyRegister.errors.*).
export type RegistrationError =
  | DepositFailure
  | "invalid"
  | "captcha"
  | "rate_limited"
  | "existing_student"
  | "intake_unavailable"
  | "not_found"
  | "already_pending";

const submissionSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email().max(200),
  phone: z.string().trim().regex(PHONE_REGEX),
  courseIds: z.array(z.string().min(1)).min(1).max(50),
  locale: z.enum(["fr", "en"]),
  turnstileToken: z.string().default(""),
  // Honeypot — see components/forms/ContactForm.tsx.
  website: z.string().default(""),
  // Refer-a-friend code from the ?ref= link, if any.
  ref: z.string().trim().max(32).default(""),
  // Code from a teacher's registration link (?teacher=), if any.
  teacher: z.string().trim().max(32).default(""),
  whatsappOptIn: z.string().optional(),
  // The required "I accept" box carries the version they were shown.
  terms: z.literal(TERMS_VERSION),
});

// Fits PawaPay's customerMessage limit (4-22 chars), same as the existing
// "Academy course fee".
const CUSTOMER_MESSAGE = "Academy registration";

async function rateLimit(key: string, limit: number): Promise<boolean> {
  const ip = getClientIp(await headers());
  return (await checkRateLimit(`academy-register:${key}:${ip}`, limit, 60_000)).success;
}

export async function submitAcademyRegistrationAction(
  formData: FormData
): Promise<{ ok: true; token: string; paymentError?: DepositFailure } | { ok: false; error: RegistrationError }> {
  if (!(await rateLimit("submit", 5))) return { ok: false, error: "rate_limited" };

  const raw = Object.fromEntries(formData.entries());
  const parsed = submissionSchema.safeParse({ ...raw, courseIds: formData.getAll("courseIds") });
  if (!parsed.success) return { ok: false, error: "invalid" };
  const input = parsed.data;

  // Pretend success to bots without creating anything.
  if (input.website) return { ok: true, token: crypto.randomBytes(24).toString("base64url") };

  const ip = getClientIp(await headers());
  if (!(await verifyTurnstileToken(input.turnstileToken, ip))) return { ok: false, error: "captcha" };

  // Course ids come from the client — keep only ones that really exist.
  const courses = await getAcademyCourses();
  const knownIds = new Set(courses.map((c) => c.id));
  const courseIds = [...new Set(input.courseIds)].filter((id) => knownIds.has(id));
  if (courseIds.length === 0) return { ok: false, error: "invalid" };

  // Which intake of each course; the form may be older than the list.
  const intakes = await getIntakes();
  const intakeIds: Record<string, string> = {};
  for (const course of courses.filter((c) => courseIds.includes(c.id))) {
    const intake = answerIntakeQuestion(
      intakeQuestion(course, intakes, todayIso()),
      String(formData.get(`intake_${course.id}`) ?? "")
    );
    if (intake === undefined) return { ok: false, error: "intake_unavailable" };
    if (intake) intakeIds[course.id] = intake.id;
  }

  // Only ask for (and store) profile answers when a chosen course needs them.
  const needsProfile = courses.some((c) => c.collectsLearnerProfile && courseIds.includes(c.id));
  const answers = parseRegistrationAnswers(formData, needsProfile ? undefined : []);
  if (!answers.ok) return { ok: false, error: "invalid" };

  // A returning learner adds courses from their dashboard instead, so they
  // never pay the registration fee twice.
  if (await hasEnrollmentWithEmail(input.email)) return { ok: false, error: "existing_student" };

  const teacher = await getTeacherByCode(input.teacher);

  const open = await getOpenAcademyApplicationByEmail(input.email);
  if (open) {
    // Already paid (activation in progress) or a payment request is still
    // on their phone — just send them back to that status page.
    const history = await getPawaPayTransactionsForReference("academy_registration", open.id);
    if (open.status === "paid" || history.some((t) => IN_PROGRESS_STATUSES.has(t.status))) {
      return { ok: true, token: open.token };
    }
    await updateAcademyApplicationDetails(open.id, {
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone,
      locale: input.locale,
      courseIds,
      intakeIds,
      answers: answers.answers,
      whatsappOptIn: input.whatsappOptIn === "on",
      termsVersion: input.terms,
      termsAgreedAt: new Date().toISOString(),
      // Keep the first referral; only fill it in if they had none.
      ...(!open.referralCode && (await isKnownReferralCode(input.ref)) ? { referralCode: input.ref.toUpperCase() } : {}),
      // The latest teacher's link they used wins.
      ...(teacher ? { teacherId: teacher.id } : {}),
    });
    const deposit = await startDeposit({ ...open, phone: input.phone }, input.phone);
    return deposit.ok ? { ok: true, token: open.token } : { ok: true, token: open.token, paymentError: deposit.reason };
  }

  const { academyRegistrationFeeCents } = await getSettings();
  const now = new Date().toISOString();
  const application: AcademyApplication = {
    id: crypto.randomUUID(),
    token: crypto.randomBytes(24).toString("base64url"),
    status: "pending_payment",
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    phone: input.phone,
    locale: input.locale,
    courseIds,
    answers: answers.answers,
    feeCents: academyRegistrationFeeCents,
    studentId: null,
    userId: null,
    createdAt: now,
    updatedAt: now,
    reviewedBy: null,
    reviewedAt: null,
    reviewNote: null,
    referralCode: (await isKnownReferralCode(input.ref)) ? input.ref.toUpperCase() : null,
    teacherId: teacher?.id ?? null,
    intakeIds,
    whatsappOptIn: input.whatsappOptIn === "on",
    termsVersion: input.terms,
    termsAgreedAt: now,
  };
  await createAcademyApplication(application);

  const deposit = await startDeposit(application, input.phone);
  // The application is saved either way, so the applicant still lands on
  // their status page — a failed first attempt is retried from there (or
  // approved by a super_admin) instead of re-submitting the whole form.
  return deposit.ok ? { ok: true, token: application.token } : { ok: true, token: application.token, paymentError: deposit.reason };
}

async function startDeposit(application: AcademyApplication, phoneNumber: string) {
  const result = await startMobileMoneyDeposit({
    phoneNumber,
    amountCents: application.feeCents,
    referenceType: "academy_registration",
    referenceId: application.id,
    customerMessage: CUSTOMER_MESSAGE,
  });
  if (!result.ok) await setAcademyApplicationStatus(application.id, "payment_failed");
  else if (application.status !== "pending_payment") await setAcademyApplicationStatus(application.id, "pending_payment");
  return result;
}

export async function retryAcademyRegistrationPaymentAction(
  token: string,
  phoneNumber: string
): Promise<{ ok: true } | { ok: false; error: RegistrationError }> {
  if (!(await rateLimit("retry", 5))) return { ok: false, error: "rate_limited" };

  const application = await getAcademyApplicationByToken(token);
  if (!application || application.status !== "payment_failed") return { ok: false, error: "not_found" };

  const history = await getPawaPayTransactionsForReference("academy_registration", application.id);
  if (history.some((t) => IN_PROGRESS_STATUSES.has(t.status))) return { ok: false, error: "already_pending" };

  const result = await startDeposit(application, phoneNumber.trim());
  return result.ok ? { ok: true } : { ok: false, error: result.reason };
}

// Polled by the status page. The token is the applicant's only credential,
// so this reveals nothing beyond their own application's status.
export async function getAcademyRegistrationStatusAction(token: string): Promise<{ status: AcademyApplicationStatus | null }> {
  const application = await getAcademyApplicationByToken(token);
  if (!application) return { status: null };

  // Throttled callers still get the stored status, just without the extra
  // PawaPay round-trip.
  if (application.status === "pending_payment" && (await rateLimit("status", 60))) {
    const [latest] = await getPawaPayTransactionsForReference("academy_registration", application.id);
    if (latest && IN_PROGRESS_STATUSES.has(latest.status)) {
      try {
        await refreshDepositStatus(latest);
      } catch (err) {
        console.error("Registration deposit status check failed:", err);
      }
      return { status: (await getAcademyApplicationByToken(token))?.status ?? null };
    }
  }
  return { status: application.status };
}
