import { notFound } from "next/navigation";
import BackLink from "@/app/admin/_components/BackLink";
import CourseStepNav from "@/app/admin/academy/_components/CourseStepNav";
import QuizQuestions from "@/app/admin/academy/_components/QuizQuestions";
import { courseViewPath, requireCourseView } from "@/lib/academy/course-view";
import { findQuizById } from "@/lib/academy/quiz";
import { formatDateTime } from "@/lib/utils/date-format";

export default async function QuizViewPage({ params }: { params: Promise<{ id: string; quizId: string }> }) {
  const { id, quizId } = await params;
  const course = await requireCourseView(id);
  const quiz = findQuizById(course, quizId);
  if (!quiz) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <BackLink href={courseViewPath(course.slug)} label={course.en.title} />
      <h1 className="mt-4 text-2xl font-bold leading-snug text-brand-dark dark:text-white">{quiz.title}</h1>
      <p className="mt-2 rounded-2xl bg-brand-yellow/10 px-4 py-3 text-sm text-brand-dark dark:text-white/80">
        This is the test as learners see it. You can read it, but not answer it.
        {quiz.timeLimitMinutes ? ` Time limit: ${quiz.timeLimitMinutes} minutes.` : " No time limit."}
        {quiz.maxAttempts === 2 && " Learners have 2 attempts: the best mark counts."}
        <span className="mt-1 block font-semibold">
          {quiz.availableAt ? `Opens ${formatDateTime(quiz.availableAt)}` : "No opening date: hidden from learners"}
          {" · "}
          {quiz.closesAt ? `Closes ${formatDateTime(quiz.closesAt)}` : "No closing date"} (Kinshasa time)
        </span>
        <span className="mt-1 block text-xs">
          These are the course&apos;s own dates. Learners in an intake follow the intake&apos;s dates, and tests never close
          for self-paced learners.
        </span>
      </p>
      {/* No form around it, and every field is disabled. */}
      <div className="mt-6 space-y-4">
        <QuizQuestions quiz={quiz} readOnly />
      </div>
      <CourseStepNav course={course} currentId={quiz.id} />
    </div>
  );
}
