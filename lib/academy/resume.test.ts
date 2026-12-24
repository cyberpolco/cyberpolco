import { describe, expect, it } from "vitest";
import { resumeTarget } from "./resume";
import type { AcademyCourse } from "@/lib/db/academy";

const now = new Date("2026-06-01T00:00:00.000Z");

function course(modules: { lessons: { id: string; availableAt?: string | null }[] }[]): AcademyCourse {
  return {
    id: "c",
    courseId: null,
    slug: "c",
    fr: { title: "", description: "" },
    en: { title: "", description: "" },
    selfPacedFeeCents: null,
    classroomFeeCents: null,
    collectsLearnerProfile: false,
    finalExam: null,
    passMark: null,
    durationHours: null,
    createdAt: "",
    createdBy: null,
    modules: modules.map((m, i) => ({
      id: `m${i}`,
      title: `Module ${i}`,
      test: null,
      lessons: m.lessons.map((l) => ({
        ...l,
        title: `Lesson ${l.id}`,
        description: "",
        materialUrl: null,
        materialFileName: null,
      })),
    })),
  };
}

const base = { learningMode: null, lessonAvailability: {} } as const;

describe("resumeTarget", () => {
  it("starts at the first lesson when nothing is done", () => {
    const t = resumeTarget({ ...base, completedLessonIds: [] }, course([{ lessons: [{ id: "a" }, { id: "b" }] }]), now);
    expect(t).toMatchObject({ lessonId: "a", moduleId: "m0", started: false });
  });

  it("skips completed lessons, crossing into the next module", () => {
    const t = resumeTarget(
      { ...base, completedLessonIds: ["a"] },
      course([{ lessons: [{ id: "a" }] }, { lessons: [{ id: "b" }] }]),
      now
    );
    expect(t).toMatchObject({ lessonId: "b", moduleId: "m1", started: true });
  });

  it("skips lessons that aren't open yet", () => {
    const t = resumeTarget(
      { ...base, completedLessonIds: [] },
      course([{ lessons: [{ id: "a", availableAt: "2027-01-01T00:00:00.000Z" }, { id: "b" }] }]),
      now
    );
    expect(t?.lessonId).toBe("b");
  });

  it("returns null when every open lesson is done", () => {
    expect(resumeTarget({ ...base, completedLessonIds: ["a"] }, course([{ lessons: [{ id: "a" }] }]), now)).toBeNull();
  });
});
