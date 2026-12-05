import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock, PlayCircle, CircleCheckBig, ChevronRight, Receipt, Award } from "lucide-react";
import { getSession } from "@/lib/auth/rbac";
import { requireOwnEnrollmentPage } from "@/lib/academy/access";
import { getAcademyCourseById, getQuizSubmissionsForEnrollment } from "@/lib/db/academy";
import { getPawaPayTransactionsForReference, IN_PROGRESS_STATUSES } from "@/lib/db/payments";
import { getReceiptsForReference } from "@/lib/db/receipts";
import { getAvailableReferralReward } from "@/lib/db/referrals";
import { progressPercent, totalLessons } from "@/lib/academy/progress";
import { courseHasFee, offeredLearningModes, LEARNING_MODE_LABELS } from "@/lib/academy/pricing";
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

  const [course, submissions] = await Promise.all([
    getAcademyCourseById(enrollment.courseId),
    getQuizSubmissionsForEnrollment(enrollment.id),
  ]);
  if (!course) notFound();

  const submissionByQuizId = new Map(submissions.map((s) => [s.quizId, s]));
  const percent = progressPercent(enrollment, course);
  const hasFee = courseHasFee(course);
  const locked = hasFee && !enrollment.feePaid;
  const resume = locked ? null : resumeTarget(enrollment, course, new Date());
  const completed = new Set(enrollment.completedLessonIds);

  // Fetched whenever this course has a fee at all (not just while locked),
  // so a student can still see past payments after unlocking.
  const paymentHistory = hasFee
    ? await getPawaPayTransactionsForReference("academy_fee", enrollment.id)
    : [];
  const receipts = await getReceiptsForReference("academy_fee", enrollment.id);
  const referralDiscount = locked && !!(await getAvailableReferralReward(enrollment.studentId));
  // paymentHistory is ordered newest-first, so the latest transaction is paymentHistory[0].
  const pendingDeposit = paymentHistory[0]
    ? { pawapayId: paymentHistory[0].pawapayId, status: paymentHistory[0].status }
    : null;

  return (
    <div className="mx-auto max-w-3xl">
      <BackLink href="/admin/academy/my-courses" label="My Courses" />

      <section className="mt-4 overflow-hidden rounded-3xl border border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2">
        <CourseCover seed={enrollment.courseId} title={course.en.title} className="h-20 sm:h-28" />
        <div className="p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-bold leading-snug text-brand-dark dark:text-white sm:text-2xl">
                {course.en.title}
              </h1>
              <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
                {course.modules.length} modules · {enrollment.completedLessonIds.length}/{totalLessons(course)} lessons
                done
                {hasFee && enrollment.feePaid && enrollment.learningMode && (
                  <> · {LEARNING_MODE_LABELS[enrollment.learningMode]}</>
                )}
              </p>
            </div>
            <ProgressRing percent={percent} size={60} />
          </div>
          {course.en.description && (
            <p className="mt-3 text-sm leading-relaxed text-brand-gray dark:text-white/70">{course.en.description}</p>
          )}

          {resume && (
            <Link
              href={lessonPath(enrollment.id, resume.moduleId, resume.lessonId)}
              className="mt-5 flex min-h-12 items-center gap-3 rounded-2xl bg-brand-blue px-4 py-3 text-white transition-transform active:scale-[0.99]"
            >
              <PlayCircle size={24} className="shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{resume.started ? "Continue learning" : "Start course"}</span>
                <span className="block truncate text-xs text-white/80">{resume.lessonTitle}</span>
              </span>
              <ChevronRight size={18} />
            </Link>
          )}

          {enrollment.certificateIssued && enrollment.certificateFileUrl && (
            <div className="mt-5 rounded-2xl bg-status-good/10 p-4">
              <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-status-good">
                <Award size={16} /> You earned your certificate
              </p>
              <LessonMaterialViewer materialUrl={enrollment.certificateFileUrl} materialFileName="Certificate.pdf" />
            </div>
          )}
        </div>
      </section>

      {locked && (
        <section className="mt-5 rounded-3xl border border-brand-yellow/30 bg-brand-yellow/10 p-5">
          <p className="mb-1 flex items-center gap-2 font-semibold text-brand-dark dark:text-white">
            <Lock size={16} className="text-brand-yellow" /> Unlock this course
          </p>
          <p className="mb-4 text-sm text-brand-gray dark:text-white/70">
            Choose how you&apos;d like to learn, then pay the one-time fee with mobile money.
          </p>
          <LearningModePayment
            enrollmentId={enrollment.id}
            options={offeredLearningModes(course)}
            initialMode={enrollment.learningMode}
            defaultPhone={enrollment.phone}
            pendingDeposit={pendingDeposit}
            paymentInFlight={paymentHistory.some((t) => IN_PROGRESS_STATUSES.has(t.status))}
            action={initiateAcademyDepositAction}
            refreshAction={refreshAcademyDepositStatusAction}
            referralDiscount={referralDiscount}
          />
        </section>
      )}

      <h2 className="mt-8 text-lg font-bold text-brand-dark dark:text-white">Course content</h2>
      <ol className="mt-3 space-y-3">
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
                    {done}/{total} lessons{m.test ? " · test" : ""}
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
          <li className="rounded-2xl border border-dashed border-black/15 p-6 text-center text-sm text-brand-gray dark:border-white/15 dark:text-white/60">
            This course has no modules yet.
          </li>
        )}
      </ol>

      {!locked && (
        <QuizStatusCard
          label="Final Exam"
          quiz={course.finalExam}
          submission={course.finalExam ? submissionByQuizId.get(course.finalExam.id) : undefined}
          href={course.finalExam ? `/admin/academy/my-courses/${enrollment.id}/quiz/${course.finalExam.id}` : ""}
        />
      )}

      {(hasFee || receipts.length > 0) && (
        <details className="group mt-8 rounded-2xl border border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-sm font-semibold text-brand-dark dark:text-white">
            <Receipt size={16} className="text-brand-blue" />
            Payments &amp; receipts
            <ChevronRight size={16} className="ml-auto transition-transform group-open:rotate-90" />
          </summary>
          <div className="px-4 pb-4">
            {hasFee && <PaymentHistoryList transactions={paymentHistory} />}
            <ReceiptsList receipts={receipts} />
          </div>
        </details>
      )}
    </div>
  );
}
