import { getAcademyCourseById, type AcademyCourse, type AcademyEnrollment } from "@/lib/db/academy";
import { getIntakeById } from "@/lib/db/intakes";
import { withIntakeDates } from "./intakes";

/**
 * The course as this learner follows it, with their intake's dates. Use this,
 * not getAcademyCourseById, wherever a lesson or test may be open or closed.
 */
export async function getCourseForEnrollment(
  enrollment: Pick<AcademyEnrollment, "courseId" | "intakeId">
): Promise<AcademyCourse | undefined> {
  const [course, intake] = await Promise.all([
    getAcademyCourseById(enrollment.courseId),
    enrollment.intakeId ? getIntakeById(enrollment.intakeId) : undefined,
  ]);
  return course && withIntakeDates(course, intake);
}
