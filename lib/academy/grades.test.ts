import { describe, expect, it } from "vitest";
import type { AcademyCourse, Quiz, QuizSubmission } from "@/lib/db/academy";
import { gradeSummary, testGrades } from "./grades";

const quiz = (id: string, questions = 1): Quiz =>
  ({ id, title: id, availableAt: null, questions: Array.from({ length: questions }, () => ({})) }) as unknown as Quiz;
const course = (tests: (Quiz | null)[], finalExam: Quiz | null) =>
  ({ modules: tests.map((test) => ({ lessons: [], test })), finalExam }) as unknown as AcademyCourse;
const result = (quizId: string, scorePercent: number, day: number, extra: Partial<QuizSubmission> = {}) =>
  ({
    quizId, scorePercent, gradingStatus: "graded", submittedAt: `2026-05-0${day}T00:00:00.000Z`, attempt: 1, ...extra,
  }) as QuizSubmission;
const open = { score: null, passMark: 60 };

describe("testGrades", () => {
  it("lists module tests then the exam, without tests that have no questions", () => {
    const grades = testGrades(course([quiz("a"), null, quiz("empty", 0)], quiz("x")), [result("a", 80, 1)]);
    expect(grades.map((g) => [g.quizId, g.status, g.score, g.isExam])).toEqual([
      ["a", "graded", 80, false],
      ["x", "not_taken", null, true],
    ]);
  });

  it("hides the partial score of a test waiting for a teacher", () => {
    const [grade] = testGrades(course([quiz("a")], null), [result("a", 40, 1, { gradingStatus: "pending_review" })]);
    expect(grade).toMatchObject({ status: "to_grade", score: null });
  });
});

describe("gradeSummary", () => {
  const c = course([quiz("a"), quiz("b")], quiz("x"));

  it("shows the last test handed in, whatever its place in the course", () => {
    const grades = testGrades(c, [result("a", 70, 3), result("b", 90, 2)]);
    expect(gradeSummary(grades, open)).toEqual({ label: "a", score: 70, passed: null });
  });

  it("shows the final mark once there is one", () => {
    const grades = testGrades(c, [result("a", 70, 1)]);
    expect(gradeSummary(grades, { score: 60, passMark: 60 })).toEqual({ label: "Final mark", score: 60, passed: true });
    expect(gradeSummary(grades, { score: 59, passMark: 60 })?.passed).toBe(false);
  });

  it("shows nothing before the first test", () => {
    expect(gradeSummary(testGrades(c, []), open)).toBeNull();
  });
});
