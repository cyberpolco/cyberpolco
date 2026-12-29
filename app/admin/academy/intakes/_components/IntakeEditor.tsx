import type { Intake } from "@/lib/academy/intakes";
import { possibleTeachers } from "@/lib/certificates/teacher";
import type { AcademyCourse } from "@/lib/db/academy";
import { getCourseTeachers } from "@/lib/db/course-teachers";
import { getUsers } from "@/lib/db/users";
import IntakeForm from "./IntakeForm";
import { toDatetimeLocalValue } from "@/lib/utils/date-format";

/** Loads what the form needs, without sending test questions to the browser. */
export default async function IntakeEditor({ course, intake }: { course: AcademyCourse; intake?: Intake }) {
  const [users, courseTeachers] = await Promise.all([getUsers(), getCourseTeachers()]);
  const canOpen = new Set(courseTeachers.filter((ct) => ct.courseId === course.id).map((ct) => ct.teacherId));
  const teachers = possibleTeachers(users).map((u) => ({
    id: u.id,
    name: u.role === "teacher" && !canOpen.has(u.id) ? `${u.name} (can't open this course yet)` : u.name!,
  }));

  const item = (kind: "lesson" | "test", { id, title }: { id: string; title: string }) => ({
    id,
    kind,
    title,
    opensAt: toDatetimeLocalValue(intake?.openingDates[id] ?? null),
    closesAt: toDatetimeLocalValue(intake?.closingDates[id] ?? null),
  });
  const groups = [
    ...course.modules.map((m) => ({
      id: m.id,
      title: m.title,
      items: [...m.lessons.map((l) => item("lesson", l)), ...(m.test ? [item("test", m.test)] : [])],
    })),
    ...(course.finalExam ? [{ id: "final", title: "Final exam", items: [item("test", course.finalExam)] }] : []),
  ];

  return (
    <IntakeForm courseId={course.id} courseTitle={course.en.title} intake={intake} teachers={teachers} groups={groups} />
  );
}
