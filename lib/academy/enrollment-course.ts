import { getAcademyCourseById, type AcademyCourse, type AcademyEnrollment } from "@/lib/db/academy";
import { getIntakeById } from "@/lib/db/intakes";
import { courseForLearner } from "./intakes";

/**
 * The course as this learner follows it, with their own dates. Use this,
 * not getAcademyCourseById, wherever a lesson or test may be open or closed.
 */
export async function getCourseForEnrollment(
  enrollment: Pick<AcademyEnrollment, "courseId" | "intakeId" | "learningMode" | "testReopenings">
): Promise<AcademyCourse | undefined> {
  const [course, intake] = await Promise.all([
    getAcademyCourseById(enrollment.courseId),
    enrollment.intakeId ? getIntakeById(enrollment.intakeId) : undefined,
  ]);
  return course && courseForLearner(course, intake, enrollment);
}
