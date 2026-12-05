import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth/rbac";
import { requireOwnEnrollmentPage } from "@/lib/academy/access";
import { getAcademyCourseById, getQuizSubmission } from "@/lib/db/academy";
import type { QuizAnswer, QuizQuestion } from "@/lib/db/academy";
import { findQuizById, isQuizAvailable } from "@/lib/academy/quiz";
import { nextStepAfterQuiz } from "@/lib/academy/sequence";
import { submitQuizAction } from "@/lib/actions/academy";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import BackLink from "@/app/admin/_components/BackLink";
import NextStepLink from "@/app/admin/academy/_components/NextStepLink";
import { formatDateTime } from "@/lib/utils/date-format";
import { Hourglass } from "lucide-react";
import ProgressRing from "@/app/admin/academy/_components/learner/ProgressRing";
import { getPortalI18n } from "@/lib/i18n/portal";
import { stepLabel } from "@/lib/academy/step-label";

// Border/background for a submitted question's review card: green/red for
// instantly-graded types, a neutral amber for a free_text answer still
// awaiting AI grading or teacher review (its correctness isn't known yet).
function cardClass(question: QuizQuestion, answer: QuizAnswer | undefined): string {
  if (question.type === "free_text") {
    if (!answer || answer.reviewStatus === "pending") {
      return "border-status-warning/30 bg-status-warning/5";
    }
    return answer.scorePercent === 100
      ? "border-status-good/30 bg-status-good/5"
      : "border-status-critical/30 bg-status-critical/5";
  }
  if (question.type === "multiple_choice") {
    return answer?.selectedOptionIndex === question.correctOptionIndex
      ? "border-status-good/30 bg-status-good/5"
      : "border-status-critical/30 bg-status-critical/5";
  }
  // multiple_select
  return answer?.scorePercent === 100
    ? "border-status-good/30 bg-status-good/5"
    : "border-status-critical/30 bg-status-critical/5";
}

export default async function QuizPage({
  params,
}: {
  params: Promise<{ enrollmentId: string; quizId: string }>;
}) {
  const session = await getSession();
  const { enrollmentId, quizId } = await params;
  const enrollment = await requireOwnEnrollmentPage(session, enrollmentId);

  const course = await getAcademyCourseById(enrollment.courseId);
  const quiz = course ? findQuizById(course, quizId) : undefined;
  if (!course || !quiz) notFound();

  const { locale, t } = await getPortalI18n();
  const submission = await getQuizSubmission(enrollment.id, quizId);
  const backHref = `/admin/academy/my-courses/${enrollment.id}`;

  if (!submission && !isQuizAvailable(quiz, new Date())) {
    return (
      <div className="mx-auto max-w-3xl">
        <BackLink href={backHref} label={course[locale].title} />
        <h1 className="mt-4 text-2xl font-bold leading-snug text-brand-dark dark:text-white">{quiz.title}</h1>
        <p className="mt-4 rounded-2xl border border-dashed border-black/15 dark:border-white/15 p-6 text-sm text-brand-gray dark:text-white/60">
          {quiz.availableAt ? t.quiz.notOpenUntil(formatDateTime(quiz.availableAt)) : t.quiz.notScheduledLong}
        </p>
      </div>
    );
  }

  if (submission) {
    const answersByQuestion = new Map(submission.answers.map((a) => [a.questionId, a]));
    const isGraded = submission.gradingStatus === "graded";

    return (
      <div className="mx-auto max-w-3xl">
        <BackLink href={backHref} label={course[locale].title} />
        <h1 className="mt-4 text-2xl font-bold leading-snug text-brand-dark dark:text-white">{quiz.title}</h1>
        <div
          className={`mt-4 flex items-center gap-4 rounded-3xl p-5 ${
            isGraded ? "bg-brand-blue/10" : "bg-status-warning/10"
          }`}
        >
          {isGraded ? (
            <ProgressRing percent={submission.scorePercent} size={64} />
          ) : (
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-status-warning/15 text-status-warning">
              <Hourglass size={26} />
            </span>
          )}
          <div className="min-w-0">
            <p className="font-semibold text-brand-dark dark:text-white">
              {isGraded ? t.quiz.yourScore : t.quiz.waitingReview}
            </p>
            <p className="mt-0.5 text-xs text-brand-gray dark:text-white/60">
              {t.quiz.submittedAt(formatDateTime(submission.submittedAt))}
            </p>
            {!isGraded && (
              <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
                {t.quiz.reviewNote}
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 space-y-4">
          {quiz.questions.map((q, i) => {
            const answer = answersByQuestion.get(q.id);
            return (
              <div key={q.id} className={`rounded-2xl border p-4 sm:p-5 ${cardClass(q, answer)}`}>
                <p className="text-sm font-medium text-brand-dark dark:text-white">
                  {i + 1}. {q.text}
                </p>

                {q.type === "multiple_choice" && (
                  <div className="mt-2 space-y-1 text-sm">
                    {q.options.map((opt, oi) => (
                      <p
                        key={oi}
                        className={
                          oi === q.correctOptionIndex
                            ? "font-semibold text-status-good"
                            : oi === answer?.selectedOptionIndex
                              ? "font-semibold text-status-critical"
                              : "text-brand-gray dark:text-white/60"
                        }
                      >
                        {opt}
                        {oi === q.correctOptionIndex && t.quiz.correct}
                        {oi === answer?.selectedOptionIndex && oi !== q.correctOptionIndex && t.quiz.yourAnswer}
                      </p>
                    ))}
                  </div>
                )}

                {q.type === "multiple_select" && (
                  <div className="mt-2 space-y-1 text-sm">
                    {q.options.map((opt, oi) => {
                      const isCorrectOption = q.correctOptionIndexes.includes(oi);
                      const wasSelected = answer?.selectedOptionIndexes?.includes(oi) ?? false;
                      return (
                        <p
                          key={oi}
                          className={
                            isCorrectOption
                              ? "font-semibold text-status-good"
                              : wasSelected
                                ? "font-semibold text-status-critical"
                                : "text-brand-gray dark:text-white/60"
                          }
                        >
                          {opt}
                          {isCorrectOption && t.quiz.correct}
                          {wasSelected && !isCorrectOption && t.quiz.yourAnswer}
                        </p>
                      );
                    })}
                  </div>
                )}

                {q.type === "free_text" && (
                  <div className="mt-2 space-y-2 text-sm">
                    <p className="whitespace-pre-wrap text-brand-gray dark:text-white/60">
                      {answer?.freeTextResponse}
                    </p>
                    {!answer || answer.reviewStatus === "pending" ? (
                      <span className="inline-block rounded-full bg-status-warning/15 px-2.5 py-0.5 text-xs font-semibold text-status-warning">
                        {t.quiz.reviewPending}
                      </span>
                    ) : (
                      <>
                        <p className="font-semibold text-brand-dark dark:text-white">
                          {t.quiz.score(answer.scorePercent)}
                        </p>
                        {answer.reviewNote && (
                          <p className="text-xs text-brand-gray dark:text-white/60">{answer.reviewNote}</p>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {isGraded && (
          <div className="mt-2">
            <NextStepLink
              step={nextStepAfterQuiz(course, quizId)}
              enrollmentId={enrollment.id}
              label={stepLabel(nextStepAfterQuiz(course, quizId), course, null, t)}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl pb-24 md:pb-0">
      <BackLink href={backHref} label={course[locale].title} />
      <h1 className="mt-4 text-2xl font-bold leading-snug text-brand-dark dark:text-white">{quiz.title}</h1>
      <p className="mt-2 rounded-2xl bg-brand-yellow/10 px-4 py-3 text-sm text-brand-dark dark:text-white/80">
        {t.quiz.intro(quiz.questions.length)}
      </p>

      <form action={submitQuizAction} className="mt-6 space-y-4">
        <input type="hidden" name="enrollmentId" value={enrollment.id} />
        <input type="hidden" name="quizId" value={quizId} />

        {quiz.questions.map((q, i) => (
          <fieldset
            key={q.id}
            className="rounded-2xl border border-black/5 bg-white p-4 dark:border-white/10 dark:bg-brand-dark-2 sm:p-5"
          >
            <legend className="sr-only">{t.quiz.questionOf(i + 1, quiz.questions.length)}</legend>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-blue">
              {t.quiz.questionOf(i + 1, quiz.questions.length)}
            </p>
            <p className="mt-1 font-medium leading-snug text-brand-dark dark:text-white">{q.text}</p>

            {q.type === "multiple_choice" && (
              <div className="mt-3 space-y-2">
                {q.options.map((opt, oi) => (
                  <label key={oi} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-black/10 px-4 py-3 text-sm text-brand-dark transition-colors hover:border-brand-blue/50 has-[:checked]:border-brand-blue has-[:checked]:bg-brand-blue/5 has-[:checked]:font-medium dark:border-white/15 dark:text-white dark:has-[:checked]:bg-brand-blue/15">
                    <input type="radio" name={`question_${q.id}`} value={oi} required className="h-5 w-5 shrink-0 accent-brand-blue" />
                    {opt}
                  </label>
                ))}
              </div>
            )}

            {q.type === "multiple_select" && (
              <div className="mt-3 space-y-2">
                <p className="text-xs text-brand-gray dark:text-white/60">{t.quiz.selectAll}</p>
                {q.options.map((opt, oi) => (
                  <label key={oi} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-black/10 px-4 py-3 text-sm text-brand-dark transition-colors hover:border-brand-blue/50 has-[:checked]:border-brand-blue has-[:checked]:bg-brand-blue/5 has-[:checked]:font-medium dark:border-white/15 dark:text-white dark:has-[:checked]:bg-brand-blue/15">
                    <input type="checkbox" name={`question_${q.id}`} value={oi} className="h-5 w-5 shrink-0 accent-brand-blue" />
                    {opt}
                  </label>
                ))}
              </div>
            )}

            {q.type === "free_text" && (
              <div className="mt-3 space-y-1">
                <textarea
                  name={`question_${q.id}`}
                  required
                  rows={6}
                  placeholder={t.quiz.typeAnswer}
                  className="w-full rounded-xl border border-black/10 px-4 py-3 text-base focus:border-brand-blue focus:outline-none dark:border-white/15 dark:bg-white/5 dark:text-white sm:text-sm"
                />
                <p className="text-xs text-brand-gray dark:text-white/60">
                  {t.quiz.aiNote}
                </p>
              </div>
            )}
          </fieldset>
        ))}
        {quiz.questions.length === 0 && (
          <p className="text-sm text-brand-gray dark:text-white/60">{t.quiz.noQuestions}</p>
        )}

        {quiz.questions.length > 0 && (
          <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-black/5 bg-white/95 px-4 py-3 backdrop-blur dark:border-white/10 dark:bg-brand-dark/95 md:static md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none md:dark:bg-transparent">
            <div className="mx-auto max-w-3xl">
              <SubmitButton pendingLabel={t.quiz.submitting} className="min-h-11 w-full py-0! md:w-auto">
                {t.quiz.submit}
              </SubmitButton>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
