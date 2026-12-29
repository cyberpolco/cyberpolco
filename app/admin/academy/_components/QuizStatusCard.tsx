import Link from "next/link";
import { Lock, FileQuestion, CircleCheckBig, Hourglass, ChevronRight } from "lucide-react";
import { isQuizAvailable } from "@/lib/academy/quiz";
import type { Quiz, QuizSubmission } from "@/lib/db/academy";
import { formatDateTime } from "@/lib/utils/date-format";
import { getPortalI18n } from "@/lib/i18n/portal";

export default async function QuizStatusCard({
  label,
  quiz,
  submission,
  href,
}: {
  label: string;
  quiz: Quiz | null;
  submission: QuizSubmission | undefined;
  href: string;
}) {
  if (!quiz) return null;
  const { t } = await getPortalI18n();

  const available = isQuizAvailable(quiz, new Date());
  const pendingReview = submission?.gradingStatus === "pending_review";

  const icon = pendingReview ? (
    <Hourglass size={18} />
  ) : submission ? (
    <CircleCheckBig size={18} />
  ) : available ? (
    <FileQuestion size={18} />
  ) : (
    <Lock size={16} />
  );
  const iconClass = pendingReview
    ? "bg-status-warning/15 text-status-warning"
    : submission
      ? "bg-status-good/15 text-status-good"
      : available
        ? "bg-brand-red/10 text-brand-red"
        : "bg-black/5 text-brand-gray dark:bg-white/10 dark:text-white/50";
  const status = pendingReview
    ? t.quiz.pendingReview
    : submission
      ? t.quiz.completedScore(submission.scorePercent)
      : available
        ? [quiz.maxAttempts === 2 ? t.quiz.openNowTwo : t.quiz.openNow, quiz.timeLimitMinutes && t.quiz.minutes(quiz.timeLimitMinutes)].filter(Boolean).join(" · ")
        : quiz.availableAt
          ? t.common.opens(formatDateTime(quiz.availableAt))
          : t.quiz.notScheduled;

  const body = (
    <>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${iconClass}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold uppercase tracking-wide text-brand-gray dark:text-white/50">
          {label}
        </span>
        <span className="block font-medium leading-snug text-brand-dark dark:text-white">{quiz.title}</span>
        <span className="mt-0.5 block text-xs text-brand-gray dark:text-white/60">{status}</span>
      </span>
    </>
  );
  const base =
    "mt-4 flex min-h-16 items-center gap-3 rounded-2xl border border-black/5 bg-white p-4 dark:border-white/10 dark:bg-brand-dark-2";

  // Clickable once there's something to do or see: take it, or review it.
  if (submission || available) {
    return (
      <Link href={href} className={`${base} transition-shadow hover:shadow-md active:bg-black/[0.02]`}>
        {body}
        {available && !submission ? (
          <span className="shrink-0 rounded-full bg-brand-red px-4 py-2 text-xs font-semibold text-white">{t.quiz.start}</span>
        ) : (
          <ChevronRight size={18} className="shrink-0 text-brand-gray/50" />
        )}
      </Link>
    );
  }
  return <div className={base}>{body}</div>;
}
