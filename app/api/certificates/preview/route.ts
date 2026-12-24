import { NextRequest, NextResponse } from "next/server";
import { canOpenStudent } from "@/lib/academy/teacher-access";
import { getSession } from "@/lib/auth/rbac";
import { buildCertificatePdf } from "@/lib/certificates/pdf";
import { parseLanguage, previewCertificate, verifyUrls } from "@/lib/certificates/service";
import { getAcademyEnrollmentById } from "@/lib/db/academy";
import { getSettings } from "@/lib/db/settings";

/**
 * A certificate marked SPECIMEN, for staff to check before issuing. With
 * ?enrollment=, that student's; without, sample details with the saved footer.
 */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session || session.mustChangePassword || !["super_admin", "teacher"].includes(session.role)) {
    return new NextResponse("Not found.", { status: 404 });
  }

  const params = req.nextUrl.searchParams;
  const enrollmentId = params.get("enrollment");
  const enrollment = enrollmentId ? await getAcademyEnrollmentById(enrollmentId) : undefined;
  if (enrollmentId && !(enrollment && canOpenStudent(session, enrollment))) {
    return new NextResponse("Not found.", { status: 404 });
  }
  const result = enrollmentId
    ? await previewCertificate({
        enrollmentId,
        studentName: params.get("name") ?? "",
        language: parseLanguage(params.get("language")) ?? "fr",
      })
    : { ok: true as const, bytes: await sample() };
  if (!result.ok) return new NextResponse(result.message, { status: 400 });

  return new NextResponse(Buffer.from(result.bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="certificate-preview.pdf"',
      "Cache-Control": "private, no-store",
    },
  });
}

async function sample(): Promise<Uint8Array> {
  const { certificateSettings } = await getSettings();
  const number = "CPC-CERT-SPECIMEN";
  return buildCertificatePdf({
    number,
    locales: ["fr", "en"],
    studentName: "Prénom Nom",
    courseTitle: { fr: "Introduction à la cybersécurité", en: "Introduction to Cybersecurity" },
    honours: "high",
    durationHours: 40,
    learningMode: "classroom",
    teacherName: "Prénom Nom",
    issuedAt: new Date(),
    verifyUrl: verifyUrls(number),
    settings: certificateSettings,
    specimen: true,
  });
}
