import type { ViewerType } from "@/lib/db/users";
import { getAcademyCourses, getAcademyEnrollmentById, getEnrollmentsByStudentId } from "@/lib/db/academy";
import { getStarlinkClientById } from "@/lib/db/starlink";
import type { ReporterType } from "./rules";

export type OwnReporter = {
  type: ReporterType;
  /** What their reports are kept under. */
  id: string;
  /** The ID people know: Student ID or Client ID. */
  code: string;
  name: string;
  /** Their courses or kits. */
  subjects: { id: string; name: string; nameFr: string }[];
};

/** The student or client signed in, or null when the account isn't linked to one. */
export async function getOwnReporter(session: {
  viewerType?: ViewerType | null;
  linkedId?: string | null;
}): Promise<OwnReporter | null> {
  if (!session.linkedId) return null;

  if (session.viewerType === "starlink_client") {
    const client = await getStarlinkClientById(session.linkedId);
    if (!client) return null;
    return {
      type: "client",
      id: client.id,
      code: client.clientId,
      name: client.name,
      subjects: client.sites.map((s) => ({ id: s.id, name: s.siteName, nameFr: s.siteName })),
    };
  }

  if (session.viewerType === "academy_student") {
    const linked = await getAcademyEnrollmentById(session.linkedId);
    if (!linked) return null;
    const [enrollments, courses] = await Promise.all([
      getEnrollmentsByStudentId(linked.studentId),
      getAcademyCourses(),
    ]);
    const own = new Set(enrollments.map((e) => e.courseId));
    return {
      type: "student",
      id: linked.studentId,
      code: linked.studentId,
      name: linked.studentName,
      subjects: courses.filter((c) => own.has(c.id)).map((c) => ({ id: c.id, name: c.en.title, nameFr: c.fr.title })),
    };
  }
  return null;
}
