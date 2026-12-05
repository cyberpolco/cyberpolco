import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { NextStep } from "@/lib/academy/sequence";

// label: the step's text in the learner's language (lib/academy/step-label.ts).
export default function NextStepLink({
  step,
  enrollmentId,
  label,
}: {
  step: NextStep;
  enrollmentId: string;
  label?: string;
}) {
  if (step.type === "none") return null;

  const href =
    step.type === "lesson"
      ? `/admin/academy/my-courses/${enrollmentId}/modules/${step.moduleId}/lessons/${step.lessonId}`
      : `/admin/academy/my-courses/${enrollmentId}/quiz/${step.quizId}`;

  return (
    <Link
      href={href}
      className="mt-4 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full bg-brand-blue px-5 text-sm font-semibold text-white hover:bg-brand-blue/90 sm:inline-flex sm:w-auto"
    >
      {label ?? step.label} <ArrowRight size={14} />
    </Link>
  );
}
