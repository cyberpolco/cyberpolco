import { describe, expect, it } from "vitest";
import type { AcademyCourse, AcademyEnrollment, Quiz, QuizSubmission } from "@/lib/db/academy";
import { canShowAnswers, courseStanding, takeAgain } from "./standing";

const quiz = (id: string): Quiz => ({
  id,
  title: id,
  availableAt: "2026-01-01T00:00:00.000Z",
  questions: [{ id: `${id}-q`, type: "multiple_choice", text: "?", options: ["a", "b"], correctOptionIndex: 0 }],
});
const course = (tests: (Quiz | null)[], finalExam: Quiz | null, passMark: number | null = null) =>
  ({
    modules: tests.map((test, i) => ({ id: `m${i}`, title: "", lessons: [{ id: `l${i}` }], test })),
    finalExam,
    passMark,
  }) as unknown as AcademyCourse;
const student = (...completedLessonIds: string[]) => ({ completedLessonIds }) as unknown as AcademyEnrollment;
const GRADED = "2026-06-01T12:00:00.000Z";
const result = (quizId: string, scorePercent: number, extra: Partial<QuizSubmission> = {}) =>
  ({
    quizId, scorePercent, gradingStatus: "graded", submittedAt: "2026-05-01T00:00:00.000Z", finalizedAt: GRADED, attempt: 1, ...extra,
  }) as QuizSubmission;
const LATER = new Date("2026-07-01T00:00:00.000Z");

describe("courseStanding", () => {
  it("counts module tests 40% and the exam 60%", () => {
    const c = course([quiz("a"), quiz("b")], quiz("x"));
    const s = courseStanding(student("l0", "l1"), c, [result("a", 100), result("b", 50), result("x", 80)], LATER);
    expect(s).toMatchObject({ score: 78, result: "passed", eligible: true });
  });

  it("counts the only kind of test 100%", () => {
    expect(courseStanding(student("l0"), course([null], quiz("x")), [result("x", 61)], LATER).score).toBe(61);
    expect(courseStanding(student("l0"), course([quiz("a")], null), [result("a", 62)], LATER).score).toBe(62);
  });

  it("uses the course's pass mark, else 60", () => {
    const at60 = [result("x", 60)];
    expect(courseStanding(student("l0"), course([null], quiz("x")), at60, LATER).result).toBe("passed");
    expect(courseStanding(student("l0"), course([null], quiz("x"), 70), at60, LATER).result).toBe("retake_open");
  });

  it("needs every current lesson, whatever else was ticked", () => {
    const c = course([null, null], quiz("x"));
    expect(courseStanding(student("l0", "removed"), c, [result("x", 90)], LATER)).toMatchObject({ result: "passed", eligible: false });
  });

  it("asks only for the lessons when there are no tests", () => {
    const empty = { ...quiz("a"), questions: [] };
    expect(courseStanding(student("l0"), course([empty], null), [], LATER)).toMatchObject({ result: "none", score: null, eligible: true });
    expect(courseStanding(student(), course([], null), [], LATER).eligible).toBe(false);
  });

  it("waits for tests not taken or not graded", () => {
    const c = course([quiz("a")], quiz("x"));
    const s = courseStanding(student("l0"), c, [result("a", 100, { gradingStatus: "pending_review" })], LATER);
    expect(s).toMatchObject({ result: "in_progress", score: null, eligible: false });
    expect(s.testsToTake.map((q) => q.id)).toEqual(["x"]);
    expect(s.testsToGrade.map((q) => q.id)).toEqual(["a"]);
  });

  it("opens the exam retake 72 hours after the last grade", () => {
    const c = course([quiz("a")], quiz("x"));
    const low = [result("a", 0, { finalizedAt: "2026-05-02T00:00:00.000Z" }), result("x", 40)];
    const at = (iso: string) => courseStanding(student("l0"), c, low, new Date(iso));
    expect(at("2026-06-04T11:59:59.000Z").result).toBe("retake_waiting");
    expect(at("2026-06-04T12:00:00.000Z")).toMatchObject({
      result: "retake_open",
      retake: { quizId: "x", opensAt: "2026-06-04T12:00:00.000Z" },
    });
  });

  it("gives no retake without an exam", () => {
    const s = courseStanding(student(), course([quiz("a"), quiz("b")], null), [result("a", 50), result("b", 20)], LATER);
    expect(s).toMatchObject({ result: "failed", retake: null, secondAttempts: [] });
  });

  it("offers a second attempt only where the test is set to 2", () => {
    const two = { ...quiz("a"), maxAttempts: 2 };
    const c = course([two, quiz("b")], null);
    const low = (extra = {}) => [{ ...result("a", 50), ...extra }, result("b", 20)];
    const s = courseStanding(student(), c, low(), LATER);
    expect(s.result).toBe("second_attempt");
    expect([takeAgain(s, "a"), takeAgain(s, "b")]).toEqual(["second_attempt", null]);
    expect(canShowAnswers(s, c, "a")).toBe(false);
    expect(canShowAnswers(s, c, "b")).toBe(true);
    // The first attempt can be the one that counts after both are used.
    expect(courseStanding(student(), c, low({ attemptsUsed: 2 }), LATER).result).toBe("failed");
    const pending = courseStanding(student(), c, low({ gradingStatus: "pending_review" }), LATER);
    expect(takeAgain(pending, "a")).toBeNull();
    expect(canShowAnswers(pending, c, "a")).toBe(false);
  });

  it("keeps the exam's own retake next to a module test's second attempt", () => {
    const c = course([{ ...quiz("a"), maxAttempts: 2 }], quiz("x"));
    const s = courseStanding(student(), c, [result("a", 10), result("x", 10)], LATER);
    expect([takeAgain(s, "a"), takeAgain(s, "x")]).toEqual(["second_attempt", "retake"]);
  });

  it("closes second attempts once the certificate is issued", () => {
    const issued = { completedLessonIds: ["l0"], certificateIssued: true } as unknown as AcademyEnrollment;
    const s = courseStanding(issued, course([{ ...quiz("a"), maxAttempts: 2 }], null), [result("a", 70)], LATER);
    expect(s).toMatchObject({ result: "passed", secondAttempts: [] });
  });

  it("allows one retake only", () => {
    const c = course([null], quiz("x"));
    expect(courseStanding(student("l0"), c, [result("x", 30, { attempt: 2 })], LATER)).toMatchObject({ result: "failed", retake: null });
    expect(courseStanding(student("l0"), c, [result("x", 75, { attempt: 2 })], LATER).eligible).toBe(true);
  });
});

describe("canShowAnswers", () => {
  const c = course([quiz("a")], quiz("x"));
  const show = (submissions: QuizSubmission[], id: string) => canShowAnswers(courseStanding(student(), c, submissions, LATER), c, id);

  it("hides the exam's until it can't be retaken", () => {
    expect(show([result("x", 90)], "x")).toBe(false); // module test still to come
    expect(show([result("a", 10), result("x", 10)], "x")).toBe(false);
    expect(show([result("a", 90), result("x", 90)], "x")).toBe(true);
    expect(show([result("a", 10), result("x", 10, { attempt: 2 })], "x")).toBe(true);
  });

  it("shows a module test's when the exam is what gets retaken", () => {
    expect(show([result("a", 10)], "a")).toBe(true);
    expect(show([result("a", 10), result("x", 10)], "a")).toBe(true);
  });
});
