import { describe, expect, it } from "vitest";
import type { QuizSubmission } from "@/lib/db/academy";
import { countedAttempts } from "./attempts";

const attempt = (quizId: string, n: number, scorePercent: number, extra: Partial<QuizSubmission> = {}) =>
  ({ enrollmentId: "e", quizId, attempt: n, scorePercent, gradingStatus: "graded", ...extra }) as QuizSubmission;
const count = (...attempts: QuizSubmission[]) =>
  countedAttempts(attempts, new Set(["exam"])).map((a) => [a.scorePercent, a.attempt, a.attemptsUsed]);

describe("countedAttempts", () => {
  it("keeps the best mark of a module test, in any order", () => {
    expect(count(attempt("t", 1, 80), attempt("t", 2, 50))).toEqual([[80, 1, 2]]);
    expect(count(attempt("t", 2, 90), attempt("t", 1, 50))).toEqual([[90, 2, 2]]);
  });

  it("keeps the last mark of the exam, even if lower", () => {
    expect(count(attempt("exam", 1, 50), attempt("exam", 2, 30))).toEqual([[30, 2, 2]]);
  });

  it("waits for an attempt not graded yet", () => {
    expect(count(attempt("t", 1, 80), attempt("t", 2, 10, { gradingStatus: "pending_review" }))).toEqual([[10, 2, 2]]);
  });

  it("keeps students and tests apart", () => {
    expect(count(attempt("t", 1, 80), attempt("u", 1, 60), attempt("t", 1, 20, { enrollmentId: "other" }))).toHaveLength(3);
  });
});
