"use client";

import { useState } from "react";
import { isQuestionShown, LEARNER_PROFILE_QUESTIONS } from "@/lib/academy/registration-questions";

// The learner-profile questions, shared by the public registration form and
// the "add this course" form inside the learner portal.
export default function ProfileQuestionFields({
  locale,
  errors,
  onAnswer,
}: {
  locale: "fr" | "en";
  // Message per question id.
  errors: Partial<Record<string, string>>;
  onAnswer: (id: string) => void;
}) {
  // Only select answers decide which follow-up questions show.
  const [selected, setSelected] = useState<Record<string, string>>({});
  const optional = locale === "fr" ? "facultatif" : "optional";
  const labelClass = "mb-1 block text-sm font-medium text-brand-dark dark:text-white";

  return LEARNER_PROFILE_QUESTIONS.filter((q) => isQuestionShown(q, (id) => selected[id] ?? "")).map((q) => {
    const inputId = `reg-q-${q.id}`;
    const error = errors[q.id];
    const errorId = `${inputId}-error`;
    const aria = { "aria-invalid": Boolean(error), "aria-describedby": error ? errorId : undefined };
    const inputClass = `w-full rounded-lg border bg-white px-4 py-2.5 text-brand-dark outline-none focus:border-brand-blue dark:bg-brand-dark-2 dark:text-white ${
      error ? "border-brand-red" : "border-black/10 dark:border-white/15"
    }`;
    const errorText = error && (
      <p id={errorId} className="mt-1 text-sm text-brand-red">
        {error}
      </p>
    );
    const label = (
      <>
        {q.label[locale]}
        {!q.required && <span className="font-normal text-brand-gray dark:text-white/60"> ({optional})</span>}
      </>
    );

    if (q.type === "multiselect") {
      return (
        <fieldset key={q.id} aria-describedby={error ? errorId : undefined}>
          <legend className={labelClass}>{label}</legend>
          <div className="flex flex-wrap gap-2">
            {q.options.map((o) => (
              <label
                key={o.value}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-black/10 px-3 py-2 text-sm text-brand-dark hover:border-brand-blue has-[:checked]:border-brand-blue has-[:checked]:bg-brand-blue/5 dark:border-white/15 dark:text-white"
              >
                <input
                  type="checkbox"
                  name={q.id}
                  value={o.value}
                  onChange={() => onAnswer(q.id)}
                  className="h-4 w-4 accent-brand-blue"
                />
                {o.label[locale]}
              </label>
            ))}
          </div>
          {errorText}
        </fieldset>
      );
    }

    if (q.type === "checkbox") {
      return (
        <div key={q.id}>
          <label className="flex cursor-pointer items-start gap-3 text-sm text-brand-dark dark:text-white">
            <input
              type="checkbox"
              name={q.id}
              value="yes"
              onChange={() => onAnswer(q.id)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-brand-blue"
              {...aria}
            />
            <span>{label}</span>
          </label>
          {errorText}
        </div>
      );
    }

    return (
      <div key={q.id}>
        <label htmlFor={inputId} className={labelClass}>
          {label}
        </label>
        {q.type === "select" ? (
          <select
            id={inputId}
            name={q.id}
            defaultValue=""
            onChange={(e) => {
              const { value } = e.currentTarget;
              setSelected((prev) => ({ ...prev, [q.id]: value }));
              onAnswer(q.id);
            }}
            className={inputClass}
            {...aria}
          >
            <option value="" />
            {q.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label[locale]}
              </option>
            ))}
          </select>
        ) : q.type === "textarea" ? (
          <textarea id={inputId} name={q.id} rows={4} onChange={() => onAnswer(q.id)} className={inputClass} {...aria} />
        ) : (
          <input
            id={inputId}
            name={q.id}
            type={q.type}
            maxLength={200}
            onChange={() => onAnswer(q.id)}
            className={inputClass}
            {...aria}
          />
        )}
        {errorText}
      </div>
    );
  });
}
