import { describe, expect, it } from "vitest";
import { stepLabel } from "./step-label";
import { PORTAL_MESSAGES } from "@/lib/i18n/portal-messages";
import type { AcademyCourse } from "@/lib/db/academy";

const course = {
  modules: [
    { id: "m1", title: "Basics", test: null, lessons: [{ id: "l1", title: "Intro" }, { id: "l2", title: "Passwords" }] },
    { id: "m2", title: "Networks", test: null, lessons: [{ id: "l3", title: "Wi-Fi" }] },
  ],
} as unknown as AcademyCourse;

describe("stepLabel", () => {
  it("names the next lesson within the same module", () => {
    expect(stepLabel({ type: "lesson", moduleId: "m1", lessonId: "l2", label: "" }, course, "m1", PORTAL_MESSAGES.fr)).toBe(
      "Leçon suivante : Passwords"
    );
  });

  it("names the next module when crossing into it", () => {
    expect(stepLabel({ type: "lesson", moduleId: "m2", lessonId: "l3", label: "" }, course, "m1", PORTAL_MESSAGES.en)).toBe(
      "Next module: Networks"
    );
  });

  it("labels tests and the final exam", () => {
    expect(stepLabel({ type: "test", quizId: "q", label: "" }, course, "m1", PORTAL_MESSAGES.fr)).toBe("Passer le test du module");
    expect(stepLabel({ type: "exam", quizId: "q", label: "" }, course, null, PORTAL_MESSAGES.en)).toBe("Final exam");
  });
});
