"use client";

import { useState, useTransition } from "react";
import type { Intake } from "@/lib/academy/intakes";
import { saveIntakeAction, type IntakeFormState } from "@/lib/actions/intakes";

const FIELD =
  "w-full rounded-lg border border-black/10 px-3 py-2 text-sm dark:border-white/15 dark:bg-white/5 dark:text-white";
const LABEL = "mb-1 block text-sm font-medium text-brand-dark dark:text-white";
const HINT = "mt-1 block text-xs text-brand-gray dark:text-white/60";
const CARD = "space-y-4 rounded-2xl border border-black/5 bg-white p-6 dark:border-white/10 dark:bg-brand-dark-2";

export default function IntakeForm({
  courseId,
  courseTitle,
  intake,
  teachers,
  groups,
}: {
  courseId: string;
  courseTitle: string;
  intake?: Intake;
  teachers: { id: string; name: string }[];
  groups: { id: string; title: string; items: { id: string; kind: "lesson" | "test"; title: string; opensAt: string; closesAt: string }[] }[];
}) {
  const [state, setState] = useState<IntakeFormState>(null);
  const [pending, startTransition] = useTransition();

  // Not the form's `action`: React would clear every date after an error.
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      setState(await saveIntakeAction(null, formData));
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-6">
      {intake && <input type="hidden" name="id" value={intake.id} />}
      <input type="hidden" name="courseId" value={courseId} />

      <div className={CARD}>
        <p className="text-sm text-brand-gray dark:text-white/60">
          Course: <span className="font-semibold text-brand-dark dark:text-white">{courseTitle}</span>
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className={LABEL}>Name in French</span>
            <input name="nameFr" required maxLength={80} defaultValue={intake?.nameFr} placeholder="Janvier 2027" className={FIELD} />
          </label>
          <label>
            <span className={LABEL}>Name in English</span>
            <input name="nameEn" required maxLength={80} defaultValue={intake?.nameEn} placeholder="January 2027" className={FIELD} />
          </label>
          <label>
            <span className={LABEL}>Start date</span>
            <input type="date" name="startDate" required defaultValue={intake?.startDate} className={FIELD} />
            <span className={HINT}>No refund of the course fee from this day on.</span>
          </label>
          <label>
            <span className={LABEL}>End date</span>
            <input type="date" name="endDate" required defaultValue={intake?.endDate} className={FIELD} />
          </label>
          <label>
            <span className={LABEL}>Registration deadline</span>
            <input type="date" name="registrationDeadline" required defaultValue={intake?.registrationDeadline} className={FIELD} />
            <span className={HINT}>Last day a learner can choose this intake.</span>
          </label>
          <label>
            <span className={LABEL}>Places</span>
            <input type="number" name="maxPlaces" min={1} step={1} defaultValue={intake?.maxPlaces ?? ""} className={FIELD} />
            <span className={HINT}>Leave empty for no limit.</span>
          </label>
        </div>
        <label className="block">
          <span className={LABEL}>Teacher</span>
          <select name="teacherId" defaultValue={intake?.teacherId ?? ""} className={`${FIELD} dark:bg-brand-dark-2`}>
            <option value="">Not set</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <span className={HINT}>
            Learners who join get this teacher, unless they registered through another teacher&apos;s link.
          </span>
        </label>
      </div>

      <div className={CARD}>
        <div>
          <h2 className="font-semibold text-brand-dark dark:text-white">Opening and closing dates</h2>
          <p className="mt-1 text-sm text-brand-gray dark:text-white/60">
            For this intake only, in Kinshasa time. A lesson without a date opens on the start date. A test without an opening date stays closed. Without a closing date, it never closes.
          </p>
        </div>
        {groups.map((g) => (
          <fieldset key={g.id} className="border-t border-black/5 pt-4 dark:border-white/10">
            <legend className="float-left mb-2 w-full text-sm font-semibold text-brand-dark dark:text-white">{g.title}</legend>
            <div className="clear-both space-y-2">
              {g.items.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 flex-1 text-brand-gray dark:text-white/70">
                    {item.kind === "test" && <span className="font-semibold">Test: </span>}
                    {item.title}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <label className="w-56">
                      <span className="mb-0.5 block text-xs text-brand-gray dark:text-white/60">Opens</span>
                      <input
                        type="datetime-local"
                        name={`opens_${item.id}`}
                        aria-label={`${item.title}: opens`}
                        defaultValue={item.opensAt}
                        className={FIELD}
                      />
                    </label>
                    {item.kind === "test" && (
                      <label className="w-56">
                        <span className="mb-0.5 block text-xs text-brand-gray dark:text-white/60">Closes (optional)</span>
                        <input
                          type="datetime-local"
                          name={`closes_${item.id}`}
                          aria-label={`${item.title}: closes`}
                          defaultValue={item.closesAt}
                          className={FIELD}
                        />
                      </label>
                    )}
                  </div>
                </div>
              ))}
              {g.items.length === 0 && <p className="text-sm text-brand-gray dark:text-white/60">No lessons yet.</p>}
            </div>
          </fieldset>
        ))}
        {groups.length === 0 && (
          <p className="text-sm text-brand-gray dark:text-white/60">This course has no lessons yet.</p>
        )}
      </div>

      {state && !state.ok && !pending && (
        <p role="alert" className="text-sm text-status-critical">
          {state.message}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-brand-red px-6 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
      >
        {pending ? "Saving..." : "Save intake"}
      </button>
    </form>
  );
}
