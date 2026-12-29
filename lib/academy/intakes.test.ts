import type { Quiz } from "@/lib/db/academy";
import { describe, expect, it } from "vitest";
import {
  answerIntakeQuestion,
  choosableIntakes,
  intakeQuestion,
  intakeStatus,
  teacherAfterIntake,
  courseForLearner,
  withIntakeDates,
  type IntakeWithPlaces,
} from "./intakes";

const TODAY = "2027-01-10";
const intake = (changes: Partial<IntakeWithPlaces> = {}): IntakeWithPlaces => ({
  id: "i1",
  courseId: "c1",
  nameFr: "Janvier",
  nameEn: "January",
  startDate: "2027-01-18",
  endDate: "2027-04-30",
  registrationDeadline: "2027-01-15",
  maxPlaces: 10,
  taken: 0,
  teacherId: null,
  openingDates: {},
  closingDates: {},
  createdAt: "",
  createdBy: null,
  ...changes,
});
const course = (selfPacedFeeCents: number | null, classroomFeeCents: number | null) => ({
  id: "c1",
  selfPacedFeeCents,
  classroomFeeCents,
});

describe("intakeStatus", () => {
  it("includes the deadline and the last day", () => {
    expect(intakeStatus(intake(), "2027-01-15")).toBe("open");
    expect(intakeStatus(intake(), "2027-01-16")).toBe("closed");
    expect(intakeStatus(intake(), "2027-04-30")).toBe("closed");
    expect(intakeStatus(intake(), "2027-05-01")).toBe("ended");
  });

  it("is full at the limit, never without one", () => {
    expect(intakeStatus(intake({ taken: 9 }), TODAY)).toBe("open");
    expect(intakeStatus(intake({ taken: 10 }), TODAY)).toBe("full");
    expect(intakeStatus(intake({ taken: 999, maxPlaces: null }), TODAY)).toBe("open");
  });
});

describe("choosableIntakes", () => {
  it("keeps the held one after the deadline, but not once full or ended", () => {
    const ids = (i: IntakeWithPlaces, today: string, held: string | null) =>
      choosableIntakes([i], "c1", today, held).map((x) => x.id);
    expect(ids(intake(), "2027-02-01", null)).toEqual([]);
    expect(ids(intake(), "2027-02-01", "i1")).toEqual(["i1"]);
    expect(ids(intake({ taken: 10 }), "2027-02-01", "i1")).toEqual([]);
    expect(ids(intake(), "2027-05-01", "i1")).toEqual([]);
  });

  it("leaves out other courses and puts the soonest first", () => {
    const list = [
      intake({ id: "later", startDate: "2027-02-01" }),
      intake({ id: "sooner" }),
      intake({ id: "other", courseId: "c2" }),
    ];
    expect(choosableIntakes(list, "c1", TODAY).map((i) => i.id)).toEqual(["sooner", "later"]);
  });
});

describe("the intake question", () => {
  const ask = (c: ReturnType<typeof course>, intakes = [intake()]) => intakeQuestion(c, intakes, TODAY);

  it("isn't asked without intakes or for a self-paced only course", () => {
    expect(ask(course(100, 200), [])).toBeNull();
    expect(ask(course(100, null))).toBeNull();
    expect(answerIntakeQuestion(null, "")).toBeNull();
  });

  it("lets learners skip it only where self-paced is offered", () => {
    expect(answerIntakeQuestion(ask(course(100, 200)), "none")).toBeNull();
    expect(answerIntakeQuestion(ask(course(null, 200)), "none")).toBeUndefined();
    expect(answerIntakeQuestion(ask(course(null, null)), "none")).toBeUndefined(); // free course
  });

  it("refuses no answer, and an intake that filled up", () => {
    const c = course(100, 200);
    expect(answerIntakeQuestion(ask(c), "i1")?.id).toBe("i1");
    expect(answerIntakeQuestion(ask(c), "")).toBeUndefined();
    expect(answerIntakeQuestion(ask(c, [intake({ taken: 10 })]), "i1")).toBeUndefined();
  });
});

describe("withIntakeDates", () => {
  const quiz = (id: string): Quiz => ({ id, title: id, availableAt: "2026-01-01T00:00:00.000Z", questions: [] });
  const lesson = (id: string) => ({
    id, title: id, description: "", materialUrl: null, materialFileName: null, availableAt: "2026-01-01T00:00:00.000Z",
  });
  const full = {
    modules: [{ id: "m1", title: "", lessons: [lesson("l1"), lesson("l2")], test: quiz("t1") }],
    finalExam: quiz("exam"),
  };

  it("replaces every date: lessons default to the start, tests to closed", () => {
    const at = "2027-02-01T08:00:00.000Z";
    const result = withIntakeDates(full, intake({ openingDates: { l2: at, exam: at } }));
    expect(result.modules[0].lessons.map((l) => l.availableAt)).toEqual(["2027-01-17T23:00:00.000Z", at]);
    expect(result.modules[0].test?.availableAt).toBeNull();
    expect(result.finalExam?.availableAt).toBe(at);
    expect(full.finalExam.availableAt).toBe("2026-01-01T00:00:00.000Z");
  });

  it("closes tests by the intake's dates, reopened ones later, and never for self-paced", () => {
    const [closed, later] = ["2027-02-05T17:00:00.000Z", "2027-02-10T17:00:00.000Z"];
    const run = intake({ closingDates: { t1: closed } });
    const closing = (learningMode: "classroom" | "self_paced", testReopenings: Record<string, string>) =>
      courseForLearner(full, run, { learningMode, testReopenings }).modules[0].test?.closesAt;
    expect(closing("classroom", {})).toBe(closed);
    expect(closing("classroom", { t1: later })).toBe(later);
    expect(closing("classroom", { t1: "2027-02-01T00:00:00.000Z", exam: later })).toBe(closed);
    expect(closing("self_paced", {})).toBeNull();
    // One saved on the course itself, before closing dates moved to intakes.
    const old = { ...full, finalExam: { ...full.finalExam, closesAt: closed } };
    expect(courseForLearner(old, undefined, { learningMode: "classroom", testReopenings: {} }).finalExam?.closesAt).toBeNull();
  });

  it("changes nothing without an intake", () => {
    expect(withIntakeDates(full, undefined)).toBe(full);
  });
});

describe("teacherAfterIntake", () => {
  it("gives the intake's teacher unless the learner got theirs another way", () => {
    expect(teacherAfterIntake(null, undefined, { teacherId: "new" })).toBe("new");
    expect(teacherAfterIntake("link", undefined, { teacherId: "new" })).toBe("link");
    expect(teacherAfterIntake("old", { teacherId: "old" }, { teacherId: "new" })).toBe("new");
    expect(teacherAfterIntake("old", { teacherId: "old" }, { teacherId: null })).toBe("old");
    expect(teacherAfterIntake("old", { teacherId: "old" }, null)).toBe("old");
  });
});
