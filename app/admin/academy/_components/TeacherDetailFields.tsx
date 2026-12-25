"use client";

import { useId } from "react";
import { TEACHER_PROFILE_LIMITS as LIMITS, type OneTimeField, type TeacherDetails } from "@/lib/academy/teacher-profile";
import { splitPhone } from "@/lib/validation/phone";

const labelClass = "mb-1 block text-sm font-medium text-brand-dark dark:text-white";
const inputClass =
  "w-full rounded-lg border border-black/10 px-4 py-2.5 outline-none focus:border-brand-blue dark:border-white/15 dark:bg-white/5 dark:text-white";

/**
 * Name, phone and qualifications, for the teacher (`oneTime`: each can be
 * changed once, then it's in `locked` and shown as text) and for super admins.
 * The server enforces the limit: parseTeacherDetails.
 */
export default function TeacherDetailFields({
  details,
  locked = [],
  oneTime = false,
}: {
  details: TeacherDetails;
  locked?: string[];
  oneTime?: boolean;
}) {
  const id = useId();
  const phone = splitPhone(details.phone);

  const row = (field: OneTimeField, label: string, input: React.ReactNode, hint?: string) => {
    const isLocked = locked.includes(field);
    const note = isLocked
      ? "You've already changed this once. Ask an admin to change it again."
      : [hint, oneTime && "You can change this only once."].filter(Boolean).join(" ");
    return (
      <div>
        {isLocked ? (
          <>
            <p className={labelClass}>{label}</p>
            <p className="whitespace-pre-line break-words rounded-lg bg-black/5 px-4 py-2.5 text-brand-dark dark:bg-white/10 dark:text-white">
              {details[field] || "—"}
            </p>
          </>
        ) : (
          <>
            <label htmlFor={`${id}-${field}`} className={labelClass}>{label}</label>
            {input}
          </>
        )}
        {note && <p className="mt-1 text-xs text-brand-gray dark:text-white/60">{note}</p>}
      </div>
    );
  };

  return (
    <>
      {row(
        "name",
        "Full name",
        <input
          id={`${id}-name`}
          name="name"
          required
          maxLength={LIMITS.name}
          defaultValue={details.name ?? ""}
          autoComplete={oneTime ? "name" : "off"}
          className={inputClass}
        />,
        "Printed on students' new certificates, so write it exactly as it should appear."
      )}
      {row(
        "phone",
        "Phone / WhatsApp",
        <div className="flex items-center gap-2">
          <span className="text-brand-gray dark:text-white/60">+</span>
          <input
            name="countryCode"
            aria-label="Country code"
            inputMode="numeric"
            maxLength={3}
            defaultValue={phone.countryCode}
            className={`${inputClass} !w-20`}
          />
          <input
            id={`${id}-phone`}
            name="localNumber"
            inputMode="tel"
            placeholder="991234567"
            defaultValue={phone.localNumber}
            className={inputClass}
          />
        </div>
      )}
      {row(
        "qualifications",
        "Qualifications and experience",
        <textarea
          id={`${id}-qualifications`}
          name="qualifications"
          rows={3}
          maxLength={LIMITS.qualifications}
          defaultValue={details.qualifications}
          placeholder="Diplomas, certificates, years of teaching"
          className={inputClass}
        />
      )}
    </>
  );
}
