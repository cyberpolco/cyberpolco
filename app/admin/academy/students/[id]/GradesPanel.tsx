import { testGrades } from "@/lib/academy/grades";
import { findQuizById, isQuizClosed, isZeroGiven } from "@/lib/academy/quiz";
import type { Standing } from "@/lib/academy/standing";
import type { AcademyCourse, QuizSubmission } from "@/lib/db/academy";
import { formatDateTime } from "@/lib/utils/date-format";
import { GiveZeroForm, ReopenTestForm } from "./MissedTestForms";

export default function GradesPanel({
  enrollmentId,
  noClosingReason,
  started,
  now,
  course,
  submissions,
  standing,
}: {
  enrollmentId: string;
  /** Why a test has no closing date for this student. */
  noClosingReason: string;
  /** Tests they started, handed in or not. */
  started: Set<string>;
  now: Date;
  course: AcademyCourse;
  submissions: QuizSubmission[];
  standing: Standing;
}) {
  const grades = testGrades(course, submissions).map((g) => {
    const quiz = findQuizById(course, g.quizId);
    const inProgress = g.status === "not_taken" && started.has(g.quizId);
    const taken = submissions.find((s) => s.quizId === g.quizId);
    const zeroGiven = !!taken && isZeroGiven(taken);
    return {
      ...g,
      inProgress,
      zeroGiven,
      closes: quiz?.closesAt ? `Closes ${formatDateTime(quiz.closesAt)} (Kinshasa time)` : `No closing date: ${noClosingReason}`,
      closedAt: ((g.status === "not_taken" && !inProgress) || (zeroGiven && g.attemptsUsed === 1)) && isQuizClosed(quiz, now) ? quiz!.closesAt! : null,
    };
  });

  return (
    <div className="mt-6 rounded-2xl border border-black/5 bg-white p-6 dark:border-white/10 dark:bg-brand-dark-2">
      <h2 className="text-sm font-bold uppercase tracking-wide text-brand-dark dark:text-white">Grades</h2>
      {grades.length === 0 ? (
        <p className="mt-2 text-sm text-brand-gray dark:text-white/60">This course has no tests yet.</p>
      ) : (
        <>
          <ul className="mt-2 divide-y divide-black/5 dark:divide-white/10">
            {grades.map((g) => (
              <li key={g.quizId} className="flex items-center justify-between gap-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-brand-dark dark:text-white">
                    {g.title}
                    {g.isExam && g.title !== "Final exam" && " (final exam)"}
                  </p>
                  {g.submittedAt && !g.zeroGiven && (
                    <p className="text-xs text-brand-gray dark:text-white/60">
                      {g.isExam && g.attemptsUsed > 1 ? "Retake handed in" : "Handed in"} {formatDateTime(g.submittedAt)}
                      {!g.isExam && g.attemptsUsed > 1 && g.status === "graded" && " · best of 2 attempts"}
                    </p>
                  )}
                  {g.status === "not_taken" && !g.closedAt && (
                    <p className="text-xs text-brand-gray dark:text-white/60">{g.closes}</p>
                  )}
                  {g.closedAt && (
                    <>
                      <p className="text-xs text-brand-gray dark:text-white/60">
                        {g.zeroGiven ? "Not taken, 0% given. Closed" : "Closed"} {formatDateTime(g.closedAt)}
                      </p>
                      <ReopenTestForm enrollmentId={enrollmentId} quizId={g.quizId} />
                      {!g.zeroGiven && <GiveZeroForm enrollmentId={enrollmentId} quizId={g.quizId} />}
                    </>
                  )}
                </div>
                {g.status === "graded" ? (
                  <span className="shrink-0 font-semibold text-brand-dark dark:text-white">{g.score}%</span>
                ) : g.status === "to_grade" ? (
                  <span className="shrink-0 rounded-full bg-status-warning/15 px-2.5 py-0.5 text-xs font-semibold text-status-warning">
                    To grade
                  </span>
                ) : g.closedAt ? (
                  <span className="shrink-0 rounded-full bg-status-critical/10 px-2.5 py-0.5 text-xs font-semibold text-status-critical">
                    Closed, not taken
                  </span>
                ) : (
                  <span className="shrink-0 text-brand-gray dark:text-white/60">
                    {g.inProgress ? "Started, not handed in" : "Not taken yet"}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-4 border-t border-black/10 pt-3 text-sm dark:border-white/15">
            <span className="font-bold text-brand-dark dark:text-white">Final mark</span>
            {standing.score === null ? (
              <span className="text-right text-brand-gray dark:text-white/60">Once every test is graded</span>
            ) : (
              <span
                className={`font-bold ${standing.score >= standing.passMark ? "text-status-good" : "text-status-warning"}`}
              >
                {standing.score}% <span className="font-normal">(pass mark {standing.passMark}%)</span>
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
