import type { QuizAnswer } from "@/lib/db/academy";

// The state of a written answer on the teacher's grading page.
export default function AnswerReviewBadge({ answer }: { answer: QuizAnswer }) {
  if (answer.reviewStatus === "approved" || answer.reviewStatus === "adjusted") {
    return (
      <span className="rounded-full bg-status-good/15 px-2.5 py-0.5 text-xs font-semibold text-status-good">
        Graded — {answer.scorePercent}%
      </span>
    );
  }

  return (
    <span className="rounded-full bg-status-warning/15 px-2.5 py-0.5 text-xs font-semibold text-status-warning">
      Waiting for grading
    </span>
  );
}
