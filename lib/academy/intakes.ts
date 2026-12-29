import type { AcademyCourse, AcademyEnrollment, Quiz } from "@/lib/db/academy";
import { courseHasFee, learningModeFeeCents } from "./pricing";
import { startOfSiteDay } from "@/lib/utils/date-format";

// Type-only import above — see the identical note in lib/academy/progress.ts.

// An intake ("session" in French) is one run of a course. Only learners who
// follow a timetable join one: classroom learners and those on free courses.
// Self-paced learners never do. A course without intakes works as before,
// with the dates set on the course itself.

export type Intake = {
  id: string;
  courseId: string;
  nameFr: string;
  nameEn: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;
  registrationDeadline: string;
  maxPlaces: number | null;
  teacherId: string | null;
  openingDates: Record<string, string>;
  closingDates: Record<string, string>;
  createdAt: string;
  createdBy: string | null;
};

/** `taken`: places already used (getIntakes in lib/db/intakes.ts). */
export type IntakeWithPlaces = Intake & { taken: number };

export type IntakeStatus = "open" | "full" | "closed" | "ended";

type StatusFields = Pick<IntakeWithPlaces, "endDate" | "registrationDeadline" | "maxPlaces" | "taken">;

/** `today`: YYYY-MM-DD. The deadline and the end date are still included. */
export function intakeStatus(intake: StatusFields, today: string): IntakeStatus {
  if (today > intake.endDate) return "ended";
  if (today > intake.registrationDeadline) return "closed";
  if (intake.maxPlaces !== null && intake.taken >= intake.maxPlaces) return "full";
  return "open";
}

/**
 * The intakes a learner may pick, soonest first. One they already hold stays
 * available after the deadline, so they can still pay for it, but not once
 * it is full: a place is only theirs when the course is paid.
 */
export function choosableIntakes<T extends IntakeWithPlaces>(
  intakes: T[],
  courseId: string,
  today: string,
  heldIntakeId: string | null = null
): T[] {
  return intakes
    .filter((i) => {
      if (i.courseId !== courseId) return false;
      const deadline = i.id === heldIntakeId ? i.endDate : i.registrationDeadline;
      return intakeStatus({ ...i, registrationDeadline: deadline }, today) === "open";
    })
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
}

export const NO_INTAKE = "none";

/** What a learner can answer to "which intake?" when joining a course. */
export function intakeQuestion<T extends IntakeWithPlaces>(
  course: Pick<AcademyCourse, "id" | "selfPacedFeeCents" | "classroomFeeCents">,
  intakes: T[],
  today: string
): { options: T[]; selfPaced: boolean } | null {
  if (!intakes.some((i) => i.courseId === course.id)) return null;
  const followsTimetable = !courseHasFee(course) || learningModeFeeCents(course, "classroom") !== null;
  if (!followsTimetable) return null;
  return {
    options: choosableIntakes(intakes, course.id, today),
    selfPaced: learningModeFeeCents(course, "self_paced") !== null,
  };
}

/** Undefined = not a valid answer (an intake that filled up or closed, or none given). */
export function answerIntakeQuestion<T extends IntakeWithPlaces>(
  question: { options: T[]; selfPaced: boolean } | null,
  answer: string
): T | null | undefined {
  if (!question) return null;
  if (answer === NO_INTAKE && question.selfPaced) return null;
  return question.options.find((i) => i.id === answer);
}

/** The course with this intake's dates in place of its own. */
export function withIntakeDates<C extends Pick<AcademyCourse, "modules" | "finalExam">>(
  course: C,
  intake: Pick<Intake, "startDate" | "openingDates" | "closingDates"> | undefined
): C {
  if (!intake) return course;
  const { openingDates, closingDates } = intake;
  const dated = (test: Quiz): Quiz => ({
    ...test,
    availableAt: openingDates[test.id] ?? null,
    closesAt: closingDates[test.id] ?? null,
  });
  const start = startOfSiteDay(intake.startDate);
  return {
    ...course,
    modules: course.modules.map((m) => ({
      ...m,
      lessons: m.lessons.map((l) => ({ ...l, availableAt: openingDates[l.id] ?? start })),
      test: m.test ? dated(m.test) : null,
    })),
    finalExam: course.finalExam ? dated(course.finalExam) : null,
  };
}

/**
 * The course as one learner follows it: their intake's dates, and the tests
 * reopened for them. Self-paced learners have no timetable, so tests never
 * close for them: someone joining late would find them all closed.
 */
export function courseForLearner<C extends Pick<AcademyCourse, "modules" | "finalExam">>(
  course: C,
  intake: Pick<Intake, "startDate" | "openingDates" | "closingDates"> | undefined,
  { learningMode, testReopenings }: Pick<AcademyEnrollment, "learningMode" | "testReopenings">
): C {
  const dated = withIntakeDates(course, intake);
  const own = (test: Quiz): Quiz => {
    if (!test.closesAt) return test;
    if (learningMode === "self_paced") return { ...test, closesAt: null };
    const reopened = testReopenings[test.id];
    // The class's date may have been moved past the student's own since.
    return reopened && new Date(reopened) > new Date(test.closesAt) ? { ...test, closesAt: reopened } : test;
  };
  return {
    ...dated,
    modules: dated.modules.map((m) => ({ ...m, test: m.test ? own(m.test) : null })),
    finalExam: dated.finalExam ? own(dated.finalExam) : null,
  };
}

/**
 * Who teaches a learner once they are in `next`. A teacher they got another
 * way (a teacher's link, a super admin) stays; one who only came with the
 * previous intake is replaced.
 */
export function teacherAfterIntake(
  currentTeacherId: string | null,
  previous: Pick<Intake, "teacherId"> | undefined,
  next: Pick<Intake, "teacherId"> | null
): string | null {
  if (!next?.teacherId) return currentTeacherId;
  const cameWithPrevious = !!previous?.teacherId && previous.teacherId === currentTeacherId;
  return !currentTeacherId || cameWithPrevious ? next.teacherId : currentTeacherId;
}

export function intakeName(intake: Pick<Intake, "nameFr" | "nameEn">, locale: "fr" | "en"): string {
  return locale === "fr" ? intake.nameFr : intake.nameEn;
}
