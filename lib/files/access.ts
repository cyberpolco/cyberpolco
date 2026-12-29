import type { SessionPayload } from "@/lib/auth/session";
import type { Role } from "@/lib/auth/roles";
import { canOpenStudent, reachableCourseIds } from "@/lib/academy/teacher-access";
import { courseHasFee } from "@/lib/academy/pricing";
import { lessonUsesFile, testUsesFile } from "@/lib/academy/lesson-media";
import { lessonAvailability } from "@/lib/academy/availability";
import { hasQuizOpened } from "@/lib/academy/quiz";
import { getCourseForEnrollment } from "@/lib/academy/enrollment-course";
import {
  getAcademyCourses,
  getAcademyEnrollmentById,
  getAcademyEnrollments,
  getEnrollmentsByStudentId,
  type AcademyCourse,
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
  "lesson-audio": ["super_admin"],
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
    case "lesson-audio":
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
  // They show the full amount paid; teachers only ever see their own share.
  if (session.role === "teacher") return false;

  const clientId = linkedId(session, "starlink_client");
  if (clientId) {
    const siteIds = (await getStarlinkClientById(clientId))?.sites.map((s) => s.id) ?? [];
    return receipts.some((r) => r.referenceType === "starlink_subscription" && siteIds.includes(r.referenceId));
  }
  const enrollmentIds = (await ownEnrollments(session)).map((e) => e.id);
  return receipts.some((r) => r.referenceType === "academy_fee" && enrollmentIds.includes(r.referenceId));
}

const testsOf = (course: AcademyCourse) =>
  [...course.modules.map((m) => m.test), course.finalExam].filter((t) => !!t);

/** Files in the courses they teach, once a super admin has approved them. */
async function teachesLesson(session: SessionPayload, url: string): Promise<boolean> {
  const taught = await reachableCourseIds(session);
  const using = (await getAcademyCourses()).filter(
    (c) =>
      c.modules.some((m) => m.lessons.some((l) => lessonUsesFile(l, url))) ||
      testsOf(c).some((t) => testUsesFile(t, url))
  );
  return using.some((c) => taught === null || taught.has(c.id));
}

/** The lesson and test pages' own rules: enrolled, fee paid, lesson or test open.
 * A closed test's audio still plays, for those who took it. */
async function canOpenLesson(session: SessionPayload, url: string): Promise<boolean> {
  const now = new Date();
  for (const enrollment of await ownEnrollments(session)) {
    const course = await getCourseForEnrollment(enrollment);
    if (!course || (courseHasFee(course) && !enrollment.feePaid)) continue;
    const lessons = course.modules.flatMap((m) => m.lessons).filter((l) => lessonUsesFile(l, url));
    if (lessons.some((l) => lessonAvailability(enrollment, l, now).available)) return true;
    if (testsOf(course).some((t) => hasQuizOpened(t, now) && testUsesFile(t, url))) return true;
  }
  return false;
}
