"use client";

import { startTransition, useActionState } from "react";
import TeacherDetailFields from "@/app/admin/academy/_components/TeacherDetailFields";
import type { TeacherDetails } from "@/lib/academy/teacher-profile";
import { saveTeacherDetailsAction } from "@/lib/actions/teacher-profile";

export default function TeacherDetailsForm({ teacherId, details }: { teacherId: string; details: TeacherDetails }) {
  const [state, save, pending] = useActionState(saveTeacherDetailsAction, null);
  return (
    <details className="mt-4">
      <summary className="cursor-pointer text-sm font-semibold text-brand-blue">
        Change name, phone or qualifications
      </summary>
      <form
        // Not `action`: React would then empty the form after an error.
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          startTransition(() => save(data));
        }}
        className="mt-3 space-y-4"
      >
        <input type="hidden" name="teacherId" value={teacherId} />
        <TeacherDetailFields details={details} />
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="rounded-full bg-brand-blue px-5 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
          >
            {pending ? "Saving..." : "Save details"}
          </button>
          {state && !pending && (
            <p role="status" className={`text-sm ${state.ok ? "text-status-good" : "text-status-critical"}`}>
              {state.message}
            </p>
          )}
        </div>
      </form>
    </details>
  );
}
