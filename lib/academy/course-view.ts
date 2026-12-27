import { notFound } from "next/navigation";
import { canOpenCourse } from "@/lib/academy/teacher-access";
import { requireRole } from "@/lib/auth/rbac";
import { getAcademyCourseBySlugOrId, type AcademyCourse } from "@/lib/db/academy";

// "View as learner" for staff: /admin/academy/courses/[id]/view/... It has no
// enrollment behind it, so nothing can be completed, answered or paid there.

/** Every page of the view must start with this. */
export async function requireCourseView(slugOrId: string): Promise<AcademyCourse> {
  const session = await requireRole(["super_admin", "teacher"]);
  const course = await getAcademyCourseBySlugOrId(slugOrId);
  if (!course || !(await canOpenCourse(session, course.id))) notFound();
  return course;
}

export type CourseStep = { id: string; kind: "lesson" | "test"; title: string; href: string };

export const courseViewPath = (slug: string) => `/admin/academy/courses/${slug}/view`;

/** Lessons and tests in the order a learner goes through them. */
export function courseSteps(course: Pick<AcademyCourse, "slug" | "modules" | "finalExam">): CourseStep[] {
  const path = courseViewPath(course.slug);
  const test = (quiz: { id: string; title: string }): CourseStep => ({
    id: quiz.id,
    kind: "test",
    title: quiz.title,
    href: `${path}/quiz/${quiz.id}`,
  });
  return [
    ...course.modules.flatMap((m) => [
      ...m.lessons.map((l): CourseStep => ({ id: l.id, kind: "lesson", title: l.title, href: `${path}/lessons/${l.id}` })),
      ...(m.test ? [test(m.test)] : []),
    ]),
    ...(course.finalExam ? [test(course.finalExam)] : []),
  ];
}
