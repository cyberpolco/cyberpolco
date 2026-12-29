import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AcademyEnrollment, QuizSubmission } from "@/lib/db/academy";

const db = vi.hoisted(() => ({
  getAcademyEnrollmentById: vi.fn(),
  getQuizSubmissionsForEnrollment: vi.fn(),
  createQuizSubmission: vi.fn(),
}));
const attempts = vi.hoisted(() => ({ getQuizAttempt: vi.fn(), startQuizAttempt: vi.fn(), saveAttemptAnswers: vi.fn(), saveFirstAnswers: vi.fn(), getOpenAttempts: vi.fn() }));
const getCourseForEnrollment = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db/client", () => ({ db: {} }));
vi.mock("@/lib/db/academy", async (original) => ({ ...(await original<object>()), ...db }));
vi.mock("@/lib/db/quiz-attempts", () => attempts);
vi.mock("@/lib/academy/enrollment-course", () => ({ getCourseForEnrollment }));
vi.mock("@/lib/auth/rbac", () => ({ requireRole: async () => ({ userId: "u", role: "viewer", viewerType: "academy_student", linkedId: "own" }), getSession: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));

import { handInExpired } from "@/lib/academy/hand-in";
import { saveQuizAnswersAction, startQuizAction, submitQuizAction } from "./academy";

const NOW = new Date("2026-05-10T10:00:00.000Z");
const PAGE = "redirect /admin/academy/my-courses/e1/quiz/t";
const course = (timeLimitMinutes: number | null, maxAttempts = 1, closesAt: string | null = null) => ({
  modules: [
    {
      lessons: [{ id: "l" }],
      test: {
        id: "t", title: "Test", availableAt: "2026-01-01T00:00:00.000Z", timeLimitMinutes, maxAttempts, closesAt,
        questions: [
          { id: "one", type: "multiple_choice", text: "", options: ["a", "b"], correctOptionIndex: 0 },
          { id: "many", type: "multiple_select", text: "", options: ["a", "b", "c"], correctOptionIndexes: [0, 2] },
        ],
      },
    },
  ],
  finalExam: null, passMark: 60, fr: { title: "" }, en: { title: "" },
});
const attempt = (expiresAt: string | null) => ({
  id: "attempt-1", enrollmentId: "e1", quizId: "t", attempt: 1, startedAt: "2026-05-10T09:00:00.000Z", expiresAt, answers: { one: ["0"], many: ["0", "2"] },
});
const form = (values: [string, string][] = []) => {
  const f = new FormData();
  f.append("enrollmentId", "e1");
  f.append("quizId", "t");
  f.append("attemptNumber", "1");
  values.forEach(([k, v]) => f.append(k, v));
  return f;
};
const handedIn = () => db.createQuizSubmission.mock.calls[0]?.[0];
const RIGHT: [string, string][] = [["question_one", "0"], ["question_many", "0"], ["question_many", "2"]];
const failedOnce = {
  quizId: "t", scorePercent: 10, gradingStatus: "graded", attempt: 1,
  submittedAt: "2026-05-01T00:00:00.000Z", finalizedAt: "2026-05-01T00:00:00.000Z",
} as QuizSubmission;

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: NOW });
  // "own" is the enrollment the account is linked to.
  db.getAcademyEnrollmentById.mockImplementation(async (id: string) => ({ id, studentId: "S1", completedLessonIds: ["l"] }) as unknown as AcademyEnrollment);
  db.getQuizSubmissionsForEnrollment.mockResolvedValue([]);
  attempts.getQuizAttempt.mockResolvedValue(undefined);
  attempts.getOpenAttempts.mockResolvedValue([]);
  getCourseForEnrollment.mockResolvedValue(course(20));
});

describe("starting", () => {
  it("starts the clock with the test's limit", async () => {
    await expect(startQuizAction(form())).rejects.toThrow(PAGE);
    expect(attempts.startQuizAttempt).toHaveBeenCalledWith("e1", "t", 1, 20, NOW);
  });

  it("starts a second attempt where the test allows two", async () => {
    getCourseForEnrollment.mockResolvedValue(course(20, 2));
    db.getQuizSubmissionsForEnrollment.mockResolvedValue([failedOnce]);
    await expect(startQuizAction(form())).rejects.toThrow(`${PAGE}?retake=1`);
    expect(attempts.startQuizAttempt).toHaveBeenCalledWith("e1", "t", 2, 20, NOW);
  });

  it("refuses someone else's test", async () => {
    db.getAcademyEnrollmentById.mockImplementation(async (id: string) => ({ id, studentId: id === "own" ? "S1" : "S2" }));
    await expect(startQuizAction(form())).rejects.toThrow(/my-courses$/);
    expect(attempts.startQuizAttempt).not.toHaveBeenCalled();
  });
});

describe("handing in", () => {
  it("works as before for a test without a limit", async () => {
    getCourseForEnrollment.mockResolvedValue(course(null));
    await expect(submitQuizAction(form(RIGHT))).rejects.toThrow(PAGE);
    expect(handedIn()).toMatchObject({ scorePercent: 100, attempt: 1, gradingStatus: "graded" });
  });

  it("marks what was sent in time, under the attempt's id", async () => {
    attempts.getQuizAttempt.mockResolvedValue(attempt("2026-05-10T10:05:00.000Z"));
    await expect(submitQuizAction(form([["question_one", "1"]]))).rejects.toThrow(PAGE);
    expect(handedIn()).toMatchObject({ id: "attempt-1", scorePercent: 0 });
  });

  it("marks the saved answers when it is too late", async () => {
    attempts.getQuizAttempt.mockResolvedValue(attempt("2026-05-10T09:30:00.000Z"));
    await expect(submitQuizAction(form([["question_one", "1"]]))).rejects.toThrow(PAGE);
    expect(handedIn()).toMatchObject({ scorePercent: 100 });
  });

  it("accepts unanswered questions when the time runs out", async () => {
    attempts.getQuizAttempt.mockResolvedValue(attempt("2026-05-10T10:00:00.000Z"));
    await expect(submitQuizAction(form())).rejects.toThrow(PAGE);
    expect(db.createQuizSubmission.mock.calls[0][1][0]).toMatchObject({ selectedOptionIndex: null, scorePercent: 0 });
  });

  it("takes a second attempt, and never a third", async () => {
    getCourseForEnrollment.mockResolvedValue(course(null, 2));
    db.getQuizSubmissionsForEnrollment.mockResolvedValue([{ ...failedOnce, attemptsUsed: 1 }]);
    await expect(submitQuizAction(form(RIGHT))).rejects.toThrow(PAGE);
    expect(handedIn()).toMatchObject({ attempt: 2 });

    db.createQuizSubmission.mockClear();
    db.getQuizSubmissionsForEnrollment.mockResolvedValue([{ ...failedOnce, attemptsUsed: 2 }]);
    await expect(submitQuizAction(form(RIGHT))).rejects.toThrow(PAGE);
    expect(db.createQuizSubmission).not.toHaveBeenCalled();
  });

  it("refuses a second attempt at a test with one, even below the pass mark", async () => {
    db.getQuizSubmissionsForEnrollment.mockResolvedValue([failedOnce]);
    await expect(submitQuizAction(form(RIGHT))).rejects.toThrow(PAGE);
    expect(db.createQuizSubmission).not.toHaveBeenCalled();
  });
});

describe("saving on the way", () => {
  it("saves in time, not after", async () => {
    attempts.getQuizAttempt.mockResolvedValue(attempt("2026-05-10T10:05:00.000Z"));
    await saveQuizAnswersAction(form(RIGHT));
    expect(attempts.saveAttemptAnswers).toHaveBeenCalledWith("attempt-1", { one: ["0"], many: ["0", "2"] });

    attempts.saveAttemptAnswers.mockClear();
    attempts.getQuizAttempt.mockResolvedValue(attempt("2026-05-10T09:30:00.000Z"));
    await saveQuizAnswersAction(form(RIGHT));
    expect(attempts.saveAttemptAnswers).not.toHaveBeenCalled();
  });

  it("keeps the first answers of a test without a time limit", async () => {
    getCourseForEnrollment.mockResolvedValue(course(null));
    await saveQuizAnswersAction(form(RIGHT));
    expect(attempts.saveFirstAnswers).toHaveBeenCalledWith("e1", "t", 1, { one: ["0"], many: ["0", "2"] }, NOW);
  });

  it("never starts a second attempt from a late save of the first", async () => {
    getCourseForEnrollment.mockResolvedValue(course(null, 2));
    db.getQuizSubmissionsForEnrollment.mockResolvedValue([{ ...failedOnce, attemptsUsed: 1 }]);
    await saveQuizAnswersAction(form(RIGHT));
    expect(attempts.saveFirstAnswers).not.toHaveBeenCalled();
  });
});

describe("closing date", () => {
  const CLOSED = "2026-05-10T09:30:00.000Z";

  it("stops whoever hasn't started", async () => {
    getCourseForEnrollment.mockResolvedValue(course(20, 1, CLOSED));
    await expect(startQuizAction(form())).rejects.toThrow(PAGE);
    expect(attempts.startQuizAttempt).not.toHaveBeenCalled();
    getCourseForEnrollment.mockResolvedValue(course(null, 1, CLOSED));
    await expect(submitQuizAction(form(RIGHT))).rejects.toThrow(PAGE);
    expect(handedIn()).toBeUndefined();
  });

  it("stops a second attempt", async () => {
    getCourseForEnrollment.mockResolvedValue(course(20, 2, CLOSED));
    db.getQuizSubmissionsForEnrollment.mockResolvedValue([{ ...failedOnce, attemptsUsed: 1 }]);
    await expect(startQuizAction(form())).rejects.toThrow(PAGE);
    expect(attempts.startQuizAttempt).not.toHaveBeenCalled();
  });

  it("leaves a timed test already started its full time", async () => {
    getCourseForEnrollment.mockResolvedValue(course(60, 1, CLOSED));
    attempts.getQuizAttempt.mockResolvedValue(attempt("2026-05-10T10:05:00.000Z"));
    await expect(submitQuizAction(form([["question_one", "1"]]))).rejects.toThrow(PAGE);
    expect(handedIn()).toMatchObject({ scorePercent: 0 });
  });

  it("marks what was saved before closing, without a time limit", async () => {
    getCourseForEnrollment.mockResolvedValue(course(null, 1, CLOSED));
    attempts.getQuizAttempt.mockResolvedValue(attempt(null));
    await expect(submitQuizAction(form([["question_one", "1"]]))).rejects.toThrow(PAGE);
    expect(handedIn()).toMatchObject({ id: "attempt-1", scorePercent: 100 });
  });
});

describe("handing in for a student who left", () => {
  it("marks the saved answers once the time is up", async () => {
    attempts.getOpenAttempts.mockResolvedValue([attempt("2026-05-10T09:30:00.000Z")]);
    expect(await handInExpired("e1")).toBe(1);
    expect(handedIn()).toMatchObject({ id: "attempt-1", scorePercent: 100, submittedAt: "2026-05-10T09:30:00.000Z", attempt: 1 });
  });

  it("does it at the closing date without a time limit, never without either", async () => {
    attempts.getOpenAttempts.mockResolvedValue([attempt(null)]);
    getCourseForEnrollment.mockResolvedValue(course(null));
    expect(await handInExpired()).toBe(0);
    getCourseForEnrollment.mockResolvedValue(course(null, 1, "2026-05-10T09:30:00.000Z"));
    expect(await handInExpired()).toBe(1);
  });

  it("leaves a test still being taken", async () => {
    attempts.getOpenAttempts.mockResolvedValue([attempt("2026-05-10T10:05:00.000Z")]);
    expect(await handInExpired()).toBe(0);
  });
});
