import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth/rbac";
import { requireOwnEnrollmentPage } from "@/lib/academy/access";
import { getCourseForEnrollment } from "@/lib/academy/enrollment-course";
import { getQuizSubmissionsForEnrollment } from "@/lib/db/academy";
import type { QuizAnswer, QuizQuestion } from "@/lib/db/academy";
import { findQuizById, hasQuizOpened, isQuizClosed, isZeroGiven, lockedTestProps } from "@/lib/academy/quiz";
import { canShowAnswers, courseStanding, takeAgain } from "@/lib/academy/standing";
import { handInExpired } from "@/lib/academy/hand-in";
import { attemptEnd, rulesTime } from "@/lib/academy/timed-test";
import { nextStepAfterQuiz } from "@/lib/academy/sequence";
import { startQuizAction, submitQuizAction } from "@/lib/actions/academy";
import { getQuizAttempt } from "@/lib/db/quiz-attempts";
import TestTimer from "@/app/admin/academy/_components/learner/TestTimer";
import LockedTest from "@/app/admin/academy/_components/learner/LockedTest";
import ClosedTest from "@/app/admin/academy/_components/learner/ClosedTest";
import HandInSaved from "@/app/admin/academy/_components/learner/HandInSaved";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import BackLink from "@/app/admin/_components/BackLink";
import LessonMediaList from "@/app/admin/academy/_components/LessonMediaList";
import QuizQuestions from "@/app/admin/academy/_components/QuizQuestions";
import NextStepLink from "@/app/admin/academy/_components/NextStepLink";
import { formatDateTime } from "@/lib/utils/date-format";
import { Hourglass } from "lucide-react";
import ProgressRing from "@/app/admin/academy/_components/learner/ProgressRing";
import { getPortalI18n } from "@/lib/i18n/portal";
import { stepLabel } from "@/lib/academy/step-label";

// Border/background for a submitted question's review card: green/red for
// instantly-graded types, a neutral amber for a free_text answer still
// waiting for a teacher to grade it (its correctness isn't known yet).
// Neutral when the right answers can't be shown yet (canShowAnswers).
function cardClass(question: QuizQuestion, answer: QuizAnswer | undefined, showAnswers: boolean): string {
  if (!showAnswers) return "border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2";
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
  searchParams,
}: {
  params: Promise<{ enrollmentId: string; quizId: string }>;
  searchParams: Promise<{ retake?: string | string[] }>;
}) {
  const session = await getSession();
  const { enrollmentId, quizId } = await params;
  const enrollment = await requireOwnEnrollmentPage(session, enrollmentId);

  const course = await getCourseForEnrollment(enrollment);
  const quiz = course ? findQuizById(course, quizId) : undefined;
  if (!course || !quiz) notFound();

  const { locale, t } = await getPortalI18n();
  const now = new Date();
  await handInExpired(enrollment.id);
  const submissions = await getQuizSubmissionsForEnrollment(enrollment.id, course);
  const submission = submissions.find((s) => s.quizId === quizId);
  // Exists once they started, or saved a first answer without a time limit. A
  // limit removed in the meantime still counts.
  const attempt = await getQuizAttempt(enrollment.id, quizId, submission ? 2 : 1);
  const at = rulesTime(attempt, submission, now);
  const standing = courseStanding(enrollment, course, submissions, at);
  const again = takeAgain(standing, quizId);
  const retaking = !!again && (await searchParams).retake === "1";
  const backHref = `/admin/academy/my-courses/${enrollment.id}`;

  const closed = isQuizClosed(quiz, at);
  if (!submission && (closed || !hasQuizOpened(quiz, now))) {
    return (
      <div className="mx-auto max-w-3xl">
        <BackLink href={backHref} label={course[locale].title} />
        <h1 className="mt-4 text-2xl font-bold leading-snug text-brand-dark dark:text-white">{quiz.title}</h1>
        {closed ? <ClosedTest closedAt={quiz.closesAt!} /> : <LockedTest {...lockedTestProps(quiz, now)} />}
      </div>
    );
  }

  if (submission && !retaking) {
    const showAnswers = canShowAnswers(standing, course, quizId);
    const answersByQuestion = new Map(submission.answers.map((a) => [a.questionId, a]));
    const isGraded = submission.gradingStatus === "graded";
    const zeroGiven = isZeroGiven(submission);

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
              {zeroGiven ? t.quiz.zeroGiven : t.quiz.submittedAt(formatDateTime(submission.submittedAt))}
              {isGraded && submission.attemptsUsed > 1 && course.finalExam?.id !== quizId && ` · ${t.quiz.bestOfTwo}`}
            </p>
            {!isGraded && (
              <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
                {t.quiz.reviewNote}
              </p>
            )}
          </div>
        </div>

        {!showAnswers && !zeroGiven && (
          <p className="mt-4 rounded-2xl bg-brand-yellow/10 px-4 py-3 text-sm text-brand-dark dark:text-white/80">
            {t.quiz.answersHidden}
          </p>
        )}
        {again && (
          <Link
            href={`${backHref}/quiz/${quizId}?retake=1`}
            className="mt-4 inline-block rounded-full bg-brand-red px-5 py-2.5 text-sm font-semibold text-white"
          >
            {again === "retake" ? t.course.retake : t.quiz.secondAttempt}
          </Link>
        )}

        {!zeroGiven && <LessonMediaList media={quiz.media} />}
        <div className="mt-6 space-y-4">
          {/* Not after a 0%: the teacher may still reopen the test. */}
          {(zeroGiven ? [] : quiz.questions).map((q, i) => {
            const answer = answersByQuestion.get(q.id);
            return (
              <div key={q.id} className={`rounded-2xl border p-4 sm:p-5 ${cardClass(q, answer, showAnswers)}`}>
                <p className="text-sm font-medium text-brand-dark dark:text-white">
                  {i + 1}. {q.text}
                </p>
                <LessonMediaList media={q.media} className="mt-3" />

                {q.type === "multiple_choice" && (
                  <div className="mt-2 space-y-1 text-sm">
                    {q.options.map((opt, oi) => (
                      <p
                        key={oi}
                        className={
                          showAnswers && oi === q.correctOptionIndex
                            ? "font-semibold text-status-good"
                            : oi === answer?.selectedOptionIndex
                              ? `font-semibold ${showAnswers ? "text-status-critical" : "text-brand-dark dark:text-white"}`
                              : "text-brand-gray dark:text-white/60"
                        }
                      >
                        {opt}
                        {showAnswers && oi === q.correctOptionIndex && t.quiz.correct}
                        {oi === answer?.selectedOptionIndex && !(showAnswers && oi === q.correctOptionIndex) && t.quiz.yourAnswer}
                      </p>
                    ))}
                  </div>
                )}

                {q.type === "multiple_select" && (
                  <div className="mt-2 space-y-1 text-sm">
                    {q.options.map((opt, oi) => {
                      const isCorrectOption = showAnswers && q.correctOptionIndexes.includes(oi);
                      const wasSelected = answer?.selectedOptionIndexes?.includes(oi) ?? false;
                      return (
                        <p
                          key={oi}
                          className={
                            isCorrectOption
                              ? "font-semibold text-status-good"
                              : wasSelected
                                ? `font-semibold ${showAnswers ? "text-status-critical" : "text-brand-dark dark:text-white"}`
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

  const count = quiz.questions.length;
  const intro = !retaking
    ? quiz.maxAttempts === 2
      ? t.quiz.introTwoAttempts(count)
      : t.quiz.intro(count)
    : again === "retake"
      ? t.quiz.retakeIntro(count)
      : t.quiz.secondAttemptIntro(count);
  const hasQuestions = quiz.questions.length > 0;
  const attemptNumber = submission ? 2 : 1;
  const endsAt = attemptEnd(attempt ?? { expiresAt: null, attempt: attemptNumber }, quiz, course);
  // The closing date, for whoever it still applies to.
  const deadline = endsAt && !attempt?.expiresAt ? formatDateTime(endsAt) : null;
  const timeIsUp = !!attempt && !!endsAt && new Date(endsAt) <= now;

  if (hasQuestions && ((quiz.timeLimitMinutes && !attempt) || timeIsUp)) {
    return (
      <div className="mx-auto max-w-3xl">
        <BackLink href={backHref} label={course[locale].title} />
        <h1 className="mt-4 text-2xl font-bold leading-snug text-brand-dark dark:text-white">{quiz.title}</h1>
        <div className="mt-4 space-y-2 rounded-2xl bg-brand-yellow/10 px-4 py-3 text-sm text-brand-dark dark:text-white/80">
          {timeIsUp ? (
            <p>{t.quiz.timeUp}</p>
          ) : (
            <>
              <p>{intro}</p>
              <p className="font-semibold">{t.quiz.timedIntro(quiz.timeLimitMinutes!)}</p>
              {deadline && <p>{t.quiz.startBefore(deadline)}</p>}
            </>
          )}
        </div>
        <form action={timeIsUp ? submitQuizAction : startQuizAction} className="mt-6">
          <input type="hidden" name="enrollmentId" value={enrollment.id} />
          <input type="hidden" name="quizId" value={quizId} />
          {timeIsUp && <HandInSaved />}
          <SubmitButton pendingLabel={timeIsUp ? t.quiz.submitting : t.quiz.starting} className="min-h-11 w-full py-0! md:w-auto">
            {timeIsUp ? t.quiz.handIn : t.quiz.startTest}
          </SubmitButton>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl pb-24 md:pb-0">
      <BackLink href={backHref} label={course[locale].title} />
      <h1 className="mt-4 text-2xl font-bold leading-snug text-brand-dark dark:text-white">{quiz.title}</h1>
      <p className="mt-2 rounded-2xl bg-brand-yellow/10 px-4 py-3 text-sm text-brand-dark dark:text-white/80">
        {intro}
        {deadline && <span className="mt-1 block font-semibold">{t.quiz.handInBefore(deadline)}</span>}
      </p>

      <form action={submitQuizAction} className="mt-6 space-y-4">
        <input type="hidden" name="enrollmentId" value={enrollment.id} />
        <input type="hidden" name="quizId" value={quizId} />

        <input type="hidden" name="attemptNumber" value={attemptNumber} />

        {hasQuestions && (
          <TestTimer
            attemptId={`${enrollment.id}:${quizId}:${attemptNumber}`}
            expiresAt={endsAt}
            serverNow={now.toISOString()}
            label={t.quiz.timeLeft}
            timeUp={t.quiz.timeUp}
            saved={t.quiz.autosaved}
            notSaved={t.quiz.notSaved}
          />
        )}
        <QuizQuestions quiz={quiz} saved={attempt?.answers} />

        {hasQuestions && (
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
