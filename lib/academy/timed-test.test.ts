import { describe, expect, it } from "vitest";
import type { AcademyCourse, Quiz } from "@/lib/db/academy";
import { answersToMark, inTime, readAnswers, testRuleChanges } from "./timed-test";

const END = "2026-05-01T10:20:00.000Z";
const at = (time: string) => new Date(`2026-05-01T${time}.000Z`);
const sent = { q: ["sent"] };
const attempt = { expiresAt: END, answers: { q: ["saved"] } };

describe("timed tests", () => {
  it("leaves a minute for answers to arrive", () => {
    expect(inTime(END, at("10:21:00"))).toBe(true);
    expect(inTime(END, at("10:21:01"))).toBe(false);
  });

  it("marks what was sent in time, and what was saved after that", () => {
    expect(answersToMark(sent, attempt, at("10:19:00"))).toEqual(sent);
    expect(answersToMark(sent, attempt, at("10:30:00"))).toEqual(attempt.answers);
  });

  it("uses the saved answers when the page only hands those in", () => {
    expect(answersToMark({}, attempt, at("10:20:10"), true)).toEqual(attempt.answers);
  });

  it("never drops the answers of a test without a clock", () => {
    expect(answersToMark(sent, undefined, at("23:00:00"), true)).toEqual(sent);
  });

  it("reads only the test's own questions, with several values each", () => {
    const form = new FormData();
    form.append("question_a", "0");
    form.append("question_a", "2");
    form.append("question_other", "1");
    const quiz = { questions: [{ id: "a" }, { id: "b" }] } as unknown as Quiz;
    expect(readAnswers(quiz, form)).toEqual({ a: ["0", "2"], b: [] });
  });
});

describe("testRuleChanges", () => {
  const course = (test: number | null | undefined, exam: number | null) =>
    ({
      modules: [{ test: { id: "t", title: "Test 1", timeLimitMinutes: test } }, { test: null }],
      finalExam: { id: "x", title: "Exam", timeLimitMinutes: exam },
    }) as unknown as AcademyCourse;

  it("lists only what changes; a test saved before limits existed has none", () => {
    expect(testRuleChanges(course(undefined, 60), course(20, 60))).toEqual([
      { title: "Test 1", rule: "Time limit", before: "none", after: "20 min" },
    ]);
    expect(testRuleChanges(course(undefined, null), course(null, null))).toEqual([]);
    expect(testRuleChanges(course(20, 60), course(20, null))).toEqual([
      { title: "Exam", rule: "Time limit", before: "60 min", after: "none" },
    ]);
    const two = course(20, 60);
    two.modules[0].test!.maxAttempts = 2;
    expect(testRuleChanges(course(20, 60), two)).toEqual([{ title: "Test 1", rule: "Attempts", before: "1", after: "2" }]);
  });
});
