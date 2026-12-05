import type { AcademyCourse } from "@/lib/db/academy";
import type { NextStep } from "./sequence";
import type { PortalMessages } from "@/lib/i18n/portal-messages";

// Type-only imports above — see lib/academy/progress.ts on keeping the DB
// client out of client bundles.

/**
 * The learner-facing label for a "what's next" step, in their language.
 * currentModuleId: the module the learner is in (null after a quiz), to tell
 * "next lesson" from "next module".
 */
export function stepLabel(
  step: NextStep,
  course: AcademyCourse,
  currentModuleId: string | null,
  t: PortalMessages
): string {
  if (step.type === "none") return "";
  if (step.type === "test") return t.lesson.takeTest;
  if (step.type === "exam") return t.lesson.finalExam;
  const courseModule = course.modules.find((m) => m.id === step.moduleId);
  if (step.moduleId !== currentModuleId) return t.lesson.nextModule(courseModule?.title ?? "");
  const lesson = courseModule?.lessons.find((l) => l.id === step.lessonId);
  return t.lesson.nextLesson(lesson?.title ?? "");
}
