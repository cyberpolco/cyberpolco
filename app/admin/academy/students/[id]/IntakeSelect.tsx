"use client";

import { useActionState } from "react";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import { setStudentIntakeAction } from "@/lib/actions/intakes";

export default function IntakeSelect({
  enrollmentId,
  intakeId,
  intakes,
}: {
  enrollmentId: string;
  intakeId: string | null;
  intakes: { id: string; label: string }[];
}) {
  const [state, action] = useActionState(setStudentIntakeAction, null);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="enrollmentId" value={enrollmentId} />
      <div className="flex flex-wrap items-center gap-2">
        {/* key: shows the saved intake once the page refreshes */}
        <select
          key={intakeId}
          name="intakeId"
          aria-label="Intake"
          defaultValue={intakeId ?? ""}
          className="w-full max-w-sm rounded-lg border border-black/10 px-3 py-2 text-sm dark:border-white/15 dark:bg-brand-dark-2 dark:text-white"
        >
          <option value="">No intake (the course&apos;s own dates)</option>
          {intakes.map((i) => (
            <option key={i.id} value={i.id}>
              {i.label}
            </option>
          ))}
        </select>
        <SubmitButton variant="subtle">Save intake</SubmitButton>
      </div>
      <p className="text-xs text-brand-gray dark:text-white/60">
        Changes when lessons and tests open. Progress and test results are kept.
      </p>
      {state && (
        <p role="status" className={`text-sm ${state.ok ? "text-status-good" : "text-status-critical"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
