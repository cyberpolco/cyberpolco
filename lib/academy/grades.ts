import type { AcademyCourse, Quiz, QuizSubmission } from "@/lib/db/academy";
import type { Standing } from "./standing";

// Type-only imports from lib/db/academy: see the note in ./progress.ts.

type Result = Omit<QuizSubmission, "answers"> & { attemptsUsed?: number };

export type TestGrade = {
  quizId: string;
  title: string;
  isExam: boolean;
  /** Null when not taken yet, or while written answers wait for a teacher. */
  score: number | null;
  status: "not_taken" | "to_grade" | "graded";
  submittedAt: string | null;
  attemptsUsed: number;
};

/**
 * Every test of the course in order, the final exam last. `submissions` holds
 * the attempt that counts of each test, for one student.
 */
export function testGrades(course: AcademyCourse, submissions: Result[]): TestGrade[] {
  const byQuiz = new Map(submissions.map((s) => [s.quizId, s]));
  const grade = (quiz: Quiz | null, title: string, isExam: boolean): TestGrade[] => {
    const taken = quiz ? byQuiz.get(quiz.id) : undefined;
    // A test without questions can't be taken.
    if (!quiz || (!taken && quiz.questions.length === 0)) return [];
    const graded = taken?.gradingStatus === "graded";
    return [
      {
        quizId: quiz.id,
        title: quiz.title || title,
        isExam,
        score: graded ? taken.scorePercent : null,
        status: !taken ? "not_taken" : graded ? "graded" : "to_grade",
        submittedAt: taken?.submittedAt ?? null,
        attemptsUsed: taken ? (taken.attemptsUsed ?? taken.attempt) : 0,
      },
    ];
  };
  return [
    ...course.modules.flatMap((m, i) => grade(m.test, `Module ${i + 1} test`, false)),
    ...grade(course.finalExam, "Final exam", true),
  ];
}

export type GradeSummary = {
  label: string;
  /** Null while the test waits for a teacher. */
  score: number | null;
  /** Only for the final mark: a single test has no pass mark. */
  passed: boolean | null;
};

/** The final mark once every test is graded, otherwise the last test handed in. */
export function gradeSummary(grades: TestGrade[], standing: Pick<Standing, "score" | "passMark">): GradeSummary | null {
  if (standing.score !== null) {
    return { label: "Final mark", score: standing.score, passed: standing.score >= standing.passMark };
  }
  const taken = grades.filter((g) => g.submittedAt !== null);
  if (taken.length === 0) return null;
  const last = taken.reduce((a, b) => (new Date(b.submittedAt!) >= new Date(a.submittedAt!) ? b : a));
  return { label: last.title, score: last.score, passed: null };
}
