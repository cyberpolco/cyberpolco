import type { SessionPayload } from "@/lib/auth/session";
import type { Role } from "@/lib/auth/roles";
import { canOpenStudent, reachableCourseIds } from "@/lib/academy/teacher-access";
import { courseHasFee } from "@/lib/academy/pricing";
import { lessonAvailability } from "@/lib/academy/availability";
import {
  getAcademyCourseById,
  getAcademyCourses,
  getAcademyEnrollmentById,
  getAcademyEnrollments,
  getEnrollmentsByStudentId,
  type AcademyEnrollment,
} from "@/lib/db/academy";
import { getReceiptsByFileUrl } from "@/lib/db/receipts";
import { getStarlinkClientById } from "@/lib/db/starlink";
import { getInvoiceByFileUrl } from "@/lib/db/starlink-invoices";
import type { PrivateFolder } from "./folders";

// Same roles as the pages each kind of file is listed on. Technicians and
// teachers see only their own side, students and courses: see below.
const STAFF: Record<PrivateFolder, Role[]> = {
  cvs: ["super_admin", "hr_recruiter"],
  receipts: ["super_admin"],
  invoices: ["super_admin", "technician"],
  certificates: ["super_admin"],
  "lesson-materials": ["super_admin"],
};

export async function canOpenFile(session: SessionPayload, folder: PrivateFolder, url: string): Promise<boolean> {
  if (session.mustChangePassword) return false;
  if (STAFF[folder].includes(session.role)) return true;

  switch (folder) {
    case "cvs":
      return false;
    case "receipts":
      return canOpenReceipt(session, url);
    case "invoices": {
      const clientId = linkedId(session, "starlink_client");
      if (!clientId) return false;
      const invoice = await getInvoiceByFileUrl(url);
      return invoice?.clientId === clientId && invoice.status !== "void";
    }
    case "certificates":
      if (session.role === "teacher") {
        return (await getAcademyEnrollments()).some((e) => e.certificateFileUrl === url && canOpenStudent(session, e));
      }
      return (await ownEnrollments(session)).some((e) => e.certificateIssued && e.certificateFileUrl === url);
    case "lesson-materials":
      return session.role === "teacher" ? teachesLesson(session, url) : canOpenLesson(session, url);
  }
}

function linkedId(session: SessionPayload, viewerType: "starlink_client" | "academy_student"): string | null {
  return session.role === "viewer" && session.viewerType === viewerType ? (session.linkedId ?? null) : null;
}

/** A student can have several enrollments; the account points at one. */
async function ownEnrollments(session: SessionPayload): Promise<AcademyEnrollment[]> {
  const id = linkedId(session, "academy_student");
  const linked = id ? await getAcademyEnrollmentById(id) : undefined;
  return linked ? getEnrollmentsByStudentId(linked.studentId) : [];
}

async function canOpenReceipt(session: SessionPayload, url: string): Promise<boolean> {
  const receipts = await getReceiptsByFileUrl(url);
  if (session.role === "technician") return receipts.some((r) => r.referenceType === "starlink_subscription");
  if (session.role === "teacher") {
    const ids = receipts.filter((r) => r.referenceType === "academy_fee").map((r) => r.referenceId);
    const enrollments = await Promise.all(ids.map((id) => getAcademyEnrollmentById(id)));
    return enrollments.some((e) => e && canOpenStudent(session, e));
  }

  const clientId = linkedId(session, "starlink_client");
  if (clientId) {
    const siteIds = (await getStarlinkClientById(clientId))?.sites.map((s) => s.id) ?? [];
    return receipts.some((r) => r.referenceType === "starlink_subscription" && siteIds.includes(r.referenceId));
  }
  const enrollmentIds = (await ownEnrollments(session)).map((e) => e.id);
  return receipts.some((r) => r.referenceType === "academy_fee" && enrollmentIds.includes(r.referenceId));
}

/**
 * Lessons of the courses they teach. A file in no course also opens: that's
 * what they just uploaded and haven't saved, or is waiting for approval.
 */
async function teachesLesson(session: SessionPayload, url: string): Promise<boolean> {
  const taught = await reachableCourseIds(session);
  const using = (await getAcademyCourses()).filter((c) =>
    c.modules.some((m) => m.lessons.some((l) => l.materialUrl === url))
  );
  return using.length === 0 || using.some((c) => taught === null || taught.has(c.id));
}

/** The lesson page's own rules: enrolled, fee paid, lesson open. */
async function canOpenLesson(session: SessionPayload, url: string): Promise<boolean> {
  const now = new Date();
  for (const enrollment of await ownEnrollments(session)) {
    const course = await getAcademyCourseById(enrollment.courseId);
    if (!course || (courseHasFee(course) && !enrollment.feePaid)) continue;
    const lessons = course.modules.flatMap((m) => m.lessons).filter((l) => l.materialUrl === url);
    if (lessons.some((l) => lessonAvailability(enrollment, l, now).available)) return true;
  }
  return false;
}
