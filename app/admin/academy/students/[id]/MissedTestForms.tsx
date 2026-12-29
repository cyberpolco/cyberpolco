"use client";

import { useActionState } from "react";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import { giveZeroAction, reopenTestAction } from "@/lib/actions/missed-tests";

/** Reopens a missed test for this student only. */
export function ReopenTestForm({ enrollmentId, quizId }: { enrollmentId: string; quizId: string }) {
  const [state, action] = useActionState(reopenTestAction, null);
  return (
    <form action={action} className="mt-2 space-y-1.5">
      <input type="hidden" name="enrollmentId" value={enrollmentId} />
      <input type="hidden" name="quizId" value={quizId} />
      <label className="block text-xs text-brand-gray dark:text-white/60" htmlFor={`reopen_${quizId}`}>
        Reopen for this student until (Kinshasa time)
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id={`reopen_${quizId}`}
          type="datetime-local"
          name="closesAt"
          required
          className="rounded-lg border border-black/10 px-3 py-1.5 text-sm dark:border-white/15 dark:bg-white/5 dark:text-white"
        />
        <SubmitButton variant="subtle" pendingLabel="Reopening...">
          Reopen
        </SubmitButton>
      </div>
      {state && (
        <p role="alert" className="text-sm text-status-critical">
          {state.message}
        </p>
      )}
    </form>
  );
}

/** Folded, so it isn't clicked by mistake. */
export function GiveZeroForm({ enrollmentId, quizId }: { enrollmentId: string; quizId: string }) {
  const [state, action] = useActionState(giveZeroAction, null);
  return (
    <details className="mt-2 text-xs text-brand-gray dark:text-white/60">
      <summary className="cursor-pointer font-semibold text-brand-blue">Give 0% instead</summary>
      <form action={action} className="mt-1.5 space-y-1.5">
        <input type="hidden" name="enrollmentId" value={enrollmentId} />
        <input type="hidden" name="quizId" value={quizId} />
        <p>The 0% counts in the final mark. You can still reopen the test later, which removes the 0%.</p>
        <SubmitButton variant="subtle" pendingLabel="Saving...">
          Give 0%
        </SubmitButton>
        {state && (
          <p role="alert" className="text-sm text-status-critical">
            {state.message}
          </p>
        )}
      </form>
    </details>
  );
}
