import { cardGrid } from "@/app/admin/_components/card-layout";
import BackLink from "@/app/admin/_components/BackLink";
import Link from "next/link";
import { handInExpired } from "@/lib/academy/hand-in";
import { getSubmissionsToGrade } from "@/lib/academy/teacher-access";
import { requireRole } from "@/lib/auth/rbac";
import { getAcademyCourseById, getAcademyEnrollmentById } from "@/lib/db/academy";
import { findQuizById } from "@/lib/academy/quiz";
import { formatDateTime } from "@/lib/utils/date-format";

export default async function QuizGradingPage() {
  const session = await requireRole(["super_admin", "teacher"]);

  // Written answers of students who ran out of time may be waiting too.
  await handInExpired();
  const submissions = await getSubmissionsToGrade(session);

  const rows = await Promise.all(
    submissions.map(async (submission) => {
      const enrollment = await getAcademyEnrollmentById(submission.enrollmentId);
      const course = enrollment ? await getAcademyCourseById(enrollment.courseId) : undefined;
      const quiz = course ? findQuizById(course, submission.quizId) : undefined;
      const pendingCount = submission.answers.filter((a) => a.reviewStatus === "pending").length;
      return { submission, enrollment, course, quiz, pendingCount };
    })
  );

  return (
    <div>
      <BackLink href="/admin/academy" label="Back to Academy" />
      <h1 className="mt-4 text-2xl font-bold text-brand-dark dark:text-white">Quiz Grading</h1>
      <p className="mt-1 text-brand-gray dark:text-white/60">
        Written answers wait here for a teacher or super admin to read and score — a student&apos;s score and
        course progression stay blocked until every answer on their submission is graded.
      </p>

      <div className={`mt-6 ${cardGrid}`}>
        {rows.map(({ submission, enrollment, course, quiz, pendingCount }) => (
          <Link
            key={submission.id}
            href={`/admin/academy/grading/${submission.id}`}
            className="block rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-4 hover:border-brand-blue/30"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-brand-dark dark:text-white">
                  {enrollment?.studentName ?? "Unknown student"} — {course?.en.title ?? "Unknown course"}
                </p>
                <p className="text-sm text-brand-gray dark:text-white/60">
                  {quiz?.title ?? "Quiz"} · Submitted {formatDateTime(submission.submittedAt)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-status-warning/15 px-2.5 py-0.5 text-xs font-semibold text-status-warning">
                  {pendingCount} to grade
                </span>
              </div>
            </div>
          </Link>
        ))}

        {rows.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-black/15 dark:border-white/15 p-6 text-center text-sm text-brand-gray dark:text-white/60">
            Nothing waiting on review.
          </div>
        )}
      </div>
    </div>
  );
}
