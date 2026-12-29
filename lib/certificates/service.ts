import crypto from "crypto";
import { BASE_URL } from "@/lib/seo";
import { courseStanding } from "@/lib/academy/standing";
import {
  getAcademyCourseById,
  getAcademyEnrollmentById,
  getQuizSubmissionsForEnrollment,
  setEnrollmentCertificate,
} from "@/lib/db/academy";
import { createCertificate, getCertificateByNumber, getCertificatesForEnrollment, type Certificate } from "@/lib/db/certificates";
import { getSettings } from "@/lib/db/settings";
import { getUsers } from "@/lib/db/users";
import { escapeHtml } from "@/lib/email/escape-html";
import { sendTemplatedEmail } from "@/lib/email/templates";
import { notifyByPhone } from "@/lib/messaging/notify";
import { putPrivateFile } from "@/lib/files/private-store";
import { reportProblem } from "@/lib/problems/report";
import { honoursFor } from "./honours";
import { certificateNumber } from "./number";
import { buildCertificatePdf, type CertificateLocale, type CertificatePdfInput } from "./pdf";
import { teacherFor } from "./teacher";

export type CertificateLanguage = Certificate["language"];

const LOCALES: Record<CertificateLanguage, CertificateLocale[]> = { fr: ["fr"], en: ["en"], both: ["fr", "en"] };

export const MAX_NAME_LENGTH = 80;

export function parseLanguage(value: string | null): CertificateLanguage | undefined {
  return value === "fr" || value === "en" || value === "both" ? value : undefined;
}

export function verifyUrls(number: string): Record<CertificateLocale, string> {
  return { fr: `${BASE_URL}/fr/verify/${number}`, en: `${BASE_URL}/en/verify/${number}` };
}

type Fail = { ok: false; message: string };
type Choices = { enrollmentId: string; studentName: string; language: CertificateLanguage };

/** Everything that goes on the certificate, or why it can't be issued yet. */
async function prepare({ enrollmentId, studentName: rawName, language }: Choices) {
  const fail = (message: string): Fail => ({ ok: false, message });

  const enrollment = await getAcademyEnrollmentById(enrollmentId);
  const course = enrollment && (await getAcademyCourseById(enrollment.courseId));
  if (!enrollment || !course) return fail("Student or course not found.");

  const studentName = rawName.trim().replace(/\s+/g, " ");
  if (!studentName) return fail("Enter the name to print on the certificate.");
  if (studentName.length > MAX_NAME_LENGTH) return fail(`The name is too long (${MAX_NAME_LENGTH} characters at most).`);

  const [submissions, users, settings] = await Promise.all([
    getQuizSubmissionsForEnrollment(enrollment.id, course),
    getUsers(),
    getSettings(),
  ]);
  const standing = courseStanding(enrollment, course, submissions, new Date());
  if (!standing.eligible) return fail("This student hasn't met the certificate requirements yet.");

  const teacher = teacherFor(enrollment, course, users);
  if (!teacher?.name) return fail("Choose this student's teacher first.");
  if (!settings.certificateSettings.signatoryName) {
    return fail("A super admin must first enter who signs certificates (Academy → Certificates).");
  }

  const pdf: Omit<CertificatePdfInput, "number" | "verifyUrl" | "issuedAt"> = {
    locales: LOCALES[language],
    studentName,
    courseTitle: { fr: course.fr.title, en: course.en.title },
    honours: honoursFor(standing.score),
    durationHours: course.durationHours,
    learningMode: enrollment.learningMode,
    teacherName: teacher.name.trim(),
    settings: settings.certificateSettings,
  };
  return { ok: true as const, enrollment, course, standing, pdf };
}

/** The PDF as it would be issued, marked SPECIMEN and without a real number. */
export async function previewCertificate(choices: Choices): Promise<Fail | { ok: true; bytes: Uint8Array }> {
  const prepared = await prepare(choices);
  if (!prepared.ok) return prepared;
  const number = "CPC-CERT-SPECIMEN";
  const bytes = await buildCertificatePdf({
    ...prepared.pdf,
    number,
    issuedAt: new Date(),
    verifyUrl: verifyUrls(number),
    specimen: true,
  });
  return { ok: true, bytes };
}

const MAX_NUMBER_ATTEMPTS = 20;

export async function issueCertificate(
  choices: Choices & { issuedBy: string }
): Promise<Fail | { ok: true; certificate: Certificate }> {
  const prepared = await prepare(choices);
  if (!prepared.ok) return prepared;
  const { enrollment, course, standing, pdf } = prepared;
  const alreadyIssued: Fail = { ok: false, message: "This student already has a certificate for this course." };
  const hasValid = async () => (await getCertificatesForEnrollment(enrollment.id)).some((c) => !c.revokedAt);
  // certificateIssued alone: a PDF uploaded by hand before the site made them.
  if (enrollment.certificateIssued || (await hasValid())) return alreadyIssued;

  const issuedAt = new Date();
  for (let attempt = 1; attempt <= MAX_NUMBER_ATTEMPTS; attempt++) {
    const number = certificateNumber({ studentId: enrollment.studentId, courseId: course.id, issuedAt }, attempt);
    if (await getCertificateByNumber(number)) continue;

    const bytes = await buildCertificatePdf({ ...pdf, number, issuedAt, verifyUrl: verifyUrls(number) });
    // Overwrites only a file left by an attempt that failed right after this.
    const fileUrl = await putPrivateFile(`certificates/${number}.pdf`, Buffer.from(bytes), {
      contentType: "application/pdf",
      allowOverwrite: true,
    });
    const certificate: Certificate = {
      id: crypto.randomUUID(),
      number,
      enrollmentId: enrollment.id,
      studentId: enrollment.studentId,
      studentName: pdf.studentName,
      courseTitleFr: course.fr.title,
      courseTitleEn: course.en.title,
      language: choices.language,
      scorePercent: standing.score,
      fileUrl,
      issuedAt: issuedAt.toISOString(),
      issuedBy: choices.issuedBy,
      revokedAt: null,
      revokedBy: null,
      revokeReason: null,
    };
    if (await createCertificate(certificate)) {
      await setEnrollmentCertificate(enrollment.id, fileUrl);
      await emailCertificate(certificate, enrollment.email);
      await notifyByPhone({
        phone: enrollment.phone,
        owner: { studentId: enrollment.studentId },
        template: "certificate_ready_text",
        dedupeKey: `certificate:${certificate.id}`,
        vars: (locale) => ({
          name: certificate.studentName,
          courseTitle: locale === "fr" ? certificate.courseTitleFr : certificate.courseTitleEn,
          certificateUrl: `${BASE_URL}/admin/academy/my-courses/${certificate.enrollmentId}`,
        }),
      });
      return { ok: true, certificate };
    }
    if (await hasValid()) return alreadyIssued;
  }
  throw new Error("No free certificate number found.");
}

/** A failed email doesn't undo the certificate: the student sees it in their portal. */
async function emailCertificate(certificate: Certificate, to: string): Promise<void> {
  const locale = certificate.language === "en" ? "en" : "fr";
  try {
    await sendTemplatedEmail({
      key: "certificate_ready",
      to,
      locale,
      vars: {
        name: escapeHtml(certificate.studentName),
        courseTitle: escapeHtml(locale === "fr" ? certificate.courseTitleFr : certificate.courseTitleEn),
        certificateNumber: certificate.number,
        certificateUrl: `${BASE_URL}/admin/academy/my-courses/${certificate.enrollmentId}`,
      },
    });
  } catch (err) {
    console.error(`Failed to email certificate ${certificate.number}:`, err);
    await reportProblem({
      key: `certificate.email:${certificate.number}`,
      severity: "daily",
      title: "A certificate email couldn't be sent",
      details: `Certificate ${certificate.number} is ready in the student's portal: tell them yourself.`,
      link: `/admin/academy/students/${certificate.enrollmentId}`,
    });
  }
}
