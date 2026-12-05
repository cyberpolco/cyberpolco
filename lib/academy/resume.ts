import type { AcademyCourse, AcademyEnrollment } from "@/lib/db/academy";
import { lessonAvailability } from "./availability";

// Type-only import above — see the identical note in lib/academy/progress.ts
// about not pulling lib/db/academy's runtime DB client into client bundles.

export type ResumeTarget = {
  moduleId: string;
  lessonId: string;
  moduleTitle: string;
  lessonTitle: string;
  // Whether the learner has finished any lesson yet: "Start" vs "Continue".
  started: boolean;
};

// The lesson a "Continue learning" button should open: the first lesson, in
// course order, that isn't completed and is open to this learner right now.
// Null when everything open is done (or nothing is open yet).
export function resumeTarget(
  enrollment: Pick<AcademyEnrollment, "completedLessonIds" | "learningMode" | "lessonAvailability">,
  course: AcademyCourse | undefined,
  now: Date
): ResumeTarget | null {
  if (!course) return null;
  const done = new Set(enrollment.completedLessonIds);
  for (const m of course.modules) {
    for (const l of m.lessons) {
      if (done.has(l.id) || !lessonAvailability(enrollment, l, now).available) continue;
      return {
        moduleId: m.id,
        lessonId: l.id,
        moduleTitle: m.title,
        lessonTitle: l.title,
        started: done.size > 0,
      };
    }
  }
  return null;
}

export function lessonPath(enrollmentId: string, moduleId: string, lessonId: string): string {
  return `/admin/academy/my-courses/${enrollmentId}/modules/${moduleId}/lessons/${lessonId}`;
}
