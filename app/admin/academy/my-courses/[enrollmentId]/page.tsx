import { myNumbers } from "@/lib/messaging/my-phone";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock, PlayCircle, CircleCheckBig, ChevronRight, Receipt, Award } from "lucide-react";
import { getSession } from "@/lib/auth/rbac";
import { requireOwnEnrollmentPage } from "@/lib/academy/access";
import { getCourseForEnrollment } from "@/lib/academy/enrollment-course";
import { getQuizSubmissionsForEnrollment } from "@/lib/db/academy";
import { getPawaPayTransactionsForReference, IN_PROGRESS_STATUSES } from "@/lib/db/payments";
import { handInExpired } from "@/lib/academy/hand-in";
import { getStartedQuizIds } from "@/lib/db/quiz-attempts";
import { getIntakes } from "@/lib/db/intakes";
import { choosableIntakes, intakeName } from "@/lib/academy/intakes";
import { formatLongDate, formatShortDate, todayIso } from "@/lib/starlink/billing";
import { getReceiptsForReference } from "@/lib/db/receipts";
import { getAvailableReferralReward } from "@/lib/db/referrals";
import { progressPercent, totalLessons } from "@/lib/academy/progress";
import { courseHasFee, offeredLearningModes } from "@/lib/academy/pricing";
import { courseStanding } from "@/lib/academy/standing";
import { formatDateTime } from "@/lib/utils/date-format";
import { getPortalI18n } from "@/lib/i18n/portal";
import { resumeTarget, lessonPath } from "@/lib/academy/resume";
import { initiateAcademyDepositAction, refreshAcademyDepositStatusAction } from "@/lib/actions/academy";
import PaymentHistoryList from "@/app/admin/_components/PaymentHistoryList";
import ReceiptsList from "@/app/admin/_components/ReceiptsList";
import BackLink from "@/app/admin/_components/BackLink";
import QuizStatusCard from "@/app/admin/academy/_components/QuizStatusCard";
import LessonMaterialViewer from "@/app/admin/academy/_components/LessonMaterialViewer";
import LearningModePayment from "@/app/admin/academy/_components/LearningModePayment";
import ProgressRing from "@/app/admin/academy/_components/learner/ProgressRing";
import CourseCover from "@/app/admin/academy/_components/learner/CourseCover";

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ enrollmentId: string }>;
}) {
  const session = await getSession();
  const { enrollmentId } = await params;
  const enrollment = await requireOwnEnrollmentPage(session, enrollmentId);

  const course = await getCourseForEnrollment(enrollment);
  if (!course) notFound();
  await handInExpired(enrollment.id);
  const [submissions, allIntakes, started] = await Promise.all([
    getQuizSubmissionsForEnrollment(enrollment.id, course),
    getIntakes(),
    getStartedQuizIds(enrollment.id),
  ]);

  const { locale, t } = await getPortalI18n();
  const submissionByQuizId = new Map(submissions.map((s) => [s.quizId, s]));
  const percent = progressPercent(enrollment, course);
  const hasFee = courseHasFee(course);
  const locked = hasFee && !enrollment.feePaid;
  const resume = locked ? null : resumeTarget(enrollment, course, new Date());
  const completed = new Set(enrollment.completedLessonIds);
  const standing = courseStanding(enrollment, course, submissions, new Date());

  const intake = allIntakes.find((i) => i.id === enrollment.intakeId);
  const hasIntakes = allIntakes.some((i) => i.courseId === course.id);
  const intakeOptions = choosableIntakes(allIntakes, course.id, todayIso(), enrollment.intakeId).map((i) => ({
    id: i.id,
    label: `${intakeName(i, locale)} (${t.intakes.dates(formatShortDate(i.startDate, locale), formatShortDate(i.endDate, locale))})`,
  }));

  // Fetched whenever this course has a fee at all (not just while locked),
  // so a student can still see past payments after unlocking.
  const paymentHistory = hasFee
    ? await getPawaPayTransactionsForReference("academy_fee", enrollment.id)
    : [];
  const receipts = await getReceiptsForReference("academy_fee", enrollment.id);
  const momoPhone = locked && session ? (await myNumbers(session))?.numbers.momo : undefined;
  const referralReward = locked ? await getAvailableReferralReward(enrollment.studentId) : undefined;
  // paymentHistory is ordered newest-first, so the latest transaction is paymentHistory[0].
  const pendingDeposit = paymentHistory[0]
    ? { pawapayId: paymentHistory[0].pawapayId, status: paymentHistory[0].status }
    : null;

  return (
    <div className="mx-auto max-w-6xl">
      <BackLink href="/admin/academy/my-courses" label={t.courses.title} />

      <section className="mt-4 overflow-hidden rounded-3xl border border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2">
        <CourseCover seed={enrollment.courseId} title={course[locale].title} className="h-20 sm:h-28" />
        <div className="p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-bold leading-snug text-brand-dark dark:text-white sm:text-2xl">
                {course[locale].title}
              </h1>
              <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
                {t.course.summary(course.modules.length, enrollment.completedLessonIds.length, totalLessons(course))}
                {hasFee && enrollment.feePaid && enrollment.learningMode && <> · {t.modes[enrollment.learningMode]}</>}
              </p>
              {intake && (
                <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
                  {t.intakes.label}: {intakeName(intake, locale)} (
                  {t.intakes.dates(formatLongDate(intake.startDate, locale), formatLongDate(intake.endDate, locale))})
                </p>
              )}
            </div>
            <ProgressRing percent={percent} size={60} />
          </div>
          {course[locale].description && (
            <p className="mt-3 text-sm leading-relaxed text-brand-gray dark:text-white/70">{course[locale].description}</p>
          )}

          {resume && (
            <Link
              href={lessonPath(enrollment.id, resume.moduleId, resume.lessonId)}
              className="mt-5 flex min-h-12 items-center gap-3 rounded-2xl bg-brand-blue px-4 py-3 text-white transition-transform active:scale-[0.99]"
            >
              <PlayCircle size={24} className="shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{resume.started ? t.course.continueLearning : t.course.startCourse}</span>
                <span className="block truncate text-xs text-white/80">{resume.lessonTitle}</span>
              </span>
              <ChevronRight size={18} />
            </Link>
          )}

          {enrollment.certificateIssued && enrollment.certificateFileUrl && (
            <div className="mt-5 rounded-2xl bg-status-good/10 p-4">
              <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-status-good">
                <Award size={16} /> {t.course.certificateEarned}
              </p>
              <LessonMaterialViewer materialUrl={enrollment.certificateFileUrl} materialFileName="Certificate.pdf" />
            </div>
          )}

          {!locked && !enrollment.certificateIssued && standing.score !== null && (
            <div
              className={`mt-5 rounded-2xl p-4 text-sm ${
                standing.result === "passed" ? "bg-status-good/10" : "bg-status-warning/10"
              }`}
            >
              <p className="font-semibold text-brand-dark dark:text-white">
                {t.course.overallScore(standing.score, standing.passMark)}
              </p>
              <p className="mt-1 text-brand-gray dark:text-white/70">
                {standing.result === "passed"
                  ? standing.lessonsDone
                    ? t.course.certificateSoon
                    : t.course.finishLessons
                  : standing.result === "retake_waiting"
                    ? t.course.retakeFrom(formatDateTime(standing.retake!.opensAt))
                    : standing.result === "retake_open"
                      ? t.course.retakeOpen
                      : standing.result === "second_attempt"
                        ? t.course.secondAttemptOpen(standing.secondAttempts.map((q) => q.title).join(", "))
                      : t.course.notPassed}
              </p>
              {standing.result === "retake_open" && (
                <Link
                  href={`/admin/academy/my-courses/${enrollment.id}/quiz/${standing.retake!.quizId}?retake=1`}
                  className="mt-3 inline-block rounded-full bg-brand-red px-4 py-2 text-xs font-semibold text-white"
                >
                  {t.course.retake}
                </Link>
              )}
            </div>
          )}
        </div>
      </section>

      {locked && (
        <section className="mt-5 rounded-3xl border border-brand-yellow/30 bg-brand-yellow/10 p-5">
          <p className="mb-1 flex items-center gap-2 font-semibold text-brand-dark dark:text-white">
            <Lock size={16} className="text-brand-yellow" /> {t.course.unlockTitle}
          </p>
          <p className="mb-4 text-sm text-brand-gray dark:text-white/70">
            {t.course.unlockBody}
          </p>
          <LearningModePayment
            enrollmentId={enrollment.id}
            options={offeredLearningModes(course)}
            initialMode={enrollment.learningMode}
            intakes={hasIntakes ? intakeOptions : null}
            initialIntakeId={enrollment.intakeId}
            defaultPhone={momoPhone ?? enrollment.phone}
            pendingDeposit={pendingDeposit}
            paymentInFlight={paymentHistory.some((t) => IN_PROGRESS_STATUSES.has(t.status))}
            action={initiateAcademyDepositAction}
            refreshAction={refreshAcademyDepositStatusAction}
            referralPayPercent={referralReward?.payPercent}
          />
        </section>
      )}

      <h2 className="mt-8 text-lg font-bold text-brand-dark dark:text-white">{t.course.content}</h2>
      <ol className="mt-3 grid gap-3 *:min-w-0 *:*:h-full lg:grid-cols-2 xl:grid-cols-3">
        {course.modules.map((m, i) => {
          const total = m.lessons.length;
          const done = m.lessons.filter((l) => completed.has(l.id)).length;
          const allDone = total > 0 && done === total;
          const inner = (
            <>
              <span
                className={
                  allDone
                    ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-status-good/15 text-status-good"
                    : locked
                      ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/5 text-brand-gray dark:bg-white/10 dark:text-white/50"
                      : "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-blue/10 text-sm font-bold text-brand-blue"
                }
              >
                {allDone ? <CircleCheckBig size={18} /> : locked ? <Lock size={15} /> : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium leading-snug text-brand-dark dark:text-white">{m.title}</span>
                <span className="mt-1.5 flex items-center gap-2">
                  <span className="h-1.5 max-w-32 flex-1 overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
                    <span
                      className={`block h-full rounded-full ${allDone ? "bg-status-good" : "bg-brand-blue"}`}
                      style={{ width: `${total ? (done / total) * 100 : 0}%` }}
                    />
                  </span>
                  <span className="text-xs tabular-nums text-brand-gray dark:text-white/60">
                    {t.course.moduleProgress(done, total, !!m.test)}
                  </span>
                </span>
              </span>
              {!locked && <ChevronRight size={18} className="shrink-0 text-brand-gray/50" />}
            </>
          );
          const base =
            "flex min-h-16 items-center gap-3 rounded-2xl border border-black/5 bg-white p-4 dark:border-white/10 dark:bg-brand-dark-2";
          return (
            <li key={m.id}>
              {locked ? (
                <div className={`${base} opacity-70`}>{inner}</div>
              ) : (
                <Link
                  href={`/admin/academy/my-courses/${enrollment.id}/modules/${m.id}`}
                  className={`${base} transition-shadow hover:shadow-md active:bg-black/[0.02]`}
                >
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
        {course.modules.length === 0 && (
          <li className="col-span-full rounded-2xl border border-dashed border-black/15 p-6 text-center text-sm text-brand-gray dark:border-white/15 dark:text-white/60">
            {t.course.noModules}
          </li>
        )}
      </ol>

      {!locked && (
        <QuizStatusCard
          label={t.course.finalExam}
          quiz={course.finalExam}
          submission={course.finalExam ? submissionByQuizId.get(course.finalExam.id) : undefined}
          href={course.finalExam ? `/admin/academy/my-courses/${enrollment.id}/quiz/${course.finalExam.id}` : ""}
          started={!!course.finalExam && started.has(course.finalExam.id)}
        />
      )}

      {(hasFee || receipts.length > 0) && (
        <details className="group mt-8 rounded-2xl border border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-sm font-semibold text-brand-dark dark:text-white">
            <Receipt size={16} className="text-brand-blue" />
            {t.course.paymentsReceipts}
            <ChevronRight size={16} className="ml-auto transition-transform group-open:rotate-90" />
          </summary>
          <div className="grid gap-x-6 px-4 pb-4 *:min-w-0 lg:grid-cols-2">
            {hasFee && <PaymentHistoryList transactions={paymentHistory} />}
            <ReceiptsList receipts={receipts} />
          </div>
        </details>
      )}
    </div>
  );
}
