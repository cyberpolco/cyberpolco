import type {
  AcademyCourse,
  MultipleChoiceQuestion,
  MultipleSelectQuestion,
  Quiz,
  QuizAnswer,
} from "@/lib/db/academy";

// Type-only import above — see the identical note in lib/academy/progress.ts
// about not pulling lib/db/academy's runtime DB client into client bundles.

// A quiz with no availableAt (never scheduled) or one still in the future
// is inaccessible — the opposite default of a lesson, which is open unless
// explicitly locked.
export function hasQuizOpened(quiz: Quiz | null | undefined, now: Date): boolean {
  if (!quiz || !quiz.availableAt) return false;
  return new Date(quiz.availableAt).getTime() <= now.getTime();
}

/** Opened, then past its closing date. */
export function isQuizClosed(quiz: Quiz | null | undefined, now: Date): boolean {
  return hasQuizOpened(quiz, now) && !!quiz?.closesAt && new Date(quiz.closesAt).getTime() <= now.getTime();
}

/** Whether a student may start it now. */
export function isQuizAvailable(quiz: Quiz | null | undefined, now: Date): boolean {
  return hasQuizOpened(quiz, now) && !isQuizClosed(quiz, now);
}

/** A 0% a teacher gave for a missed test: every test really taken has answers. */
export function isZeroGiven(submission: { answers: unknown[]; scorePercent: number }): boolean {
  return submission.answers.length === 0 && submission.scorePercent === 0;
}

/** Whether to warn that it closes within a day. */
export function closesSoon(quiz: Quiz, now: Date): boolean {
  const left = quiz.closesAt ? new Date(quiz.closesAt).getTime() - now.getTime() : 0;
  return left > 0 && left <= 24 * 60 * 60 * 1000;
}

/** What a student may know about a test before it opens. Never the questions themselves. */
export function lockedTestProps(quiz: Quiz, now: Date) {
  return {
    opensAt: quiz.availableAt,
    closesAt: quiz.closesAt ?? null,
    serverNow: now.toISOString(),
    minutes: quiz.timeLimitMinutes ?? null,
    attempts: quiz.maxAttempts ?? 1,
    questions: quiz.questions.length,
  };
}

export function scoreMultipleChoice(question: MultipleChoiceQuestion, selectedOptionIndex: number | null): number {
  return selectedOptionIndex === question.correctOptionIndex ? 100 : 0;
}

// Exact-set match — full credit only if the student picked every correct
// option and no incorrect ones, otherwise 0. No partial credit.
export function scoreMultipleSelect(
  question: MultipleSelectQuestion,
  selectedOptionIndexes: number[] | null
): number {
  const selected = new Set(selectedOptionIndexes ?? []);
  const correct = new Set(question.correctOptionIndexes);
  if (selected.size !== correct.size) return 0;
  for (const i of selected) if (!correct.has(i)) return 0;
  return 100;
}

// free_text has no automatic scorer: its answer starts at scorePercent 0
// with reviewStatus "pending", and counts once a teacher sets the score.

export function computeSubmissionScore(answers: { scorePercent: number }[]): number {
  if (answers.length === 0) return 0;
  return Math.round(answers.reduce((sum, a) => sum + a.scorePercent, 0) / answers.length);
}

// A submission is fully graded once no answer is waiting for a teacher —
// the choke point recomputeSubmissionScore uses to decide whether
// gradingStatus flips to "graded".
export function isSubmissionFullyGraded(answers: Pick<QuizAnswer, "reviewStatus">[]): boolean {
  return answers.every((a) => a.reviewStatus !== "pending");
}

// Searches every module's test plus the course's final exam for a matching
// quiz id — the two places a quiz can live on a course.
export function findQuizById(course: AcademyCourse | undefined, quizId: string): Quiz | undefined {
  if (!course) return undefined;
  if (course.finalExam?.id === quizId) return course.finalExam;
  for (const m of course.modules) {
    if (m.test?.id === quizId) return m.test;
  }
  return undefined;
}
