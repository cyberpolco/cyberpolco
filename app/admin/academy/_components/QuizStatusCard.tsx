import Link from "next/link";
import { FileQuestion, CircleCheckBig, Hourglass, ChevronRight } from "lucide-react";
import { closesSoon, hasQuizOpened, isQuizClosed, isZeroGiven, lockedTestProps } from "@/lib/academy/quiz";
import type { Quiz, QuizSubmission } from "@/lib/db/academy";
import LockedTest from "./learner/LockedTest";
import ClosedTest from "./learner/ClosedTest";
import { formatDateTime } from "@/lib/utils/date-format";
import { getPortalI18n } from "@/lib/i18n/portal";

export default async function QuizStatusCard({
  label,
  quiz,
  submission,
  href,
  started = false,
}: {
  label: string;
  quiz: Quiz | null;
  submission: QuizSubmission | undefined;
  href: string;
  /** They started it: it can still be opened once closed. */
  started?: boolean;
}) {
  if (!quiz) return null;
  const { t } = await getPortalI18n();

  const now = new Date();
  if (!submission && !started && isQuizClosed(quiz, now)) {
    return <ClosedTest label={label} title={quiz.title} closedAt={quiz.closesAt!} />;
  }
  if (!submission && !hasQuizOpened(quiz, now)) {
    return <LockedTest key={quiz.id} label={label} title={quiz.title} {...lockedTestProps(quiz, now)} />;
  }
  const pendingReview = submission?.gradingStatus === "pending_review";

  const icon = pendingReview ? (
    <Hourglass size={18} />
  ) : submission ? (
    <CircleCheckBig size={18} />
  ) : (
    <FileQuestion size={18} />
  );
  const iconClass = pendingReview
    ? "bg-status-warning/15 text-status-warning"
    : submission
      ? "bg-status-good/15 text-status-good"
      : "bg-brand-red/10 text-brand-red";
  const status = pendingReview
    ? t.quiz.pendingReview
    : submission
      ? isZeroGiven(submission)
        ? t.quiz.zeroGivenShort
        : t.quiz.completedScore(submission.scorePercent)
      : [quiz.maxAttempts === 2 ? t.quiz.openNowTwo : t.quiz.openNow, quiz.timeLimitMinutes && t.quiz.minutes(quiz.timeLimitMinutes)].filter(Boolean).join(" · ");

  const body = (
    <>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${iconClass}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold uppercase tracking-wide text-brand-gray dark:text-white/50">
          {label}
        </span>
        <span className="block font-medium leading-snug text-brand-dark dark:text-white">{quiz.title}</span>
        <span className="mt-0.5 block text-xs text-brand-gray dark:text-white/60">{status}</span>
        {!submission && !started && quiz.closesAt && (
          <span
            className={`mt-0.5 block text-xs ${closesSoon(quiz, now) ? "font-semibold text-status-warning" : "text-brand-gray dark:text-white/60"}`}
          >
            {(closesSoon(quiz, now) ? t.quiz.closesSoon : t.quiz.closesOn)(formatDateTime(quiz.closesAt))}
          </span>
        )}
      </span>
    </>
  );
  const base =
    "mt-4 flex min-h-16 items-center gap-3 rounded-2xl border border-black/5 bg-white p-4 dark:border-white/10 dark:bg-brand-dark-2";

  return (
    <Link href={href} className={`${base} transition-shadow hover:shadow-md active:bg-black/[0.02]`}>
      {body}
      {submission ? (
        <ChevronRight size={18} className="shrink-0 text-brand-gray/50" />
      ) : (
        <span className="shrink-0 rounded-full bg-brand-red px-4 py-2 text-xs font-semibold text-white">{t.quiz.start}</span>
      )}
    </Link>
  );
}
