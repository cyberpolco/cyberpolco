"use client";

import { startTransition, useActionState } from "react";
import {
  languageNames,
  TEACHER_LANGUAGES,
  TEACHER_PROFILE_LIMITS as LIMITS,
  type TeacherProfile,
} from "@/lib/academy/teacher-profile";
import { saveMyTeacherProfileAction } from "@/lib/actions/teacher-profile";

const labelClass = "mb-1 block text-sm font-medium text-brand-dark dark:text-white";
const hintClass = "mt-1 text-xs text-brand-gray dark:text-white/60";
const inputClass =
  "w-full rounded-lg border border-black/10 px-4 py-2.5 outline-none focus:border-brand-blue dark:border-white/15 dark:bg-white/5 dark:text-white";

export default function TeacherProfileForm({
  name,
  phone,
  profile,
}: {
  name: string;
  phone: { countryCode: string; localNumber: string };
  profile: TeacherProfile;
}) {
  const [state, save, pending] = useActionState(saveMyTeacherProfileAction, null);

  return (
    <form
      // Not `action`: React would then empty the form after an error.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => save(data));
      }}
      className="space-y-5"
    >
      <div>
        <label htmlFor="tp-name" className={labelClass}>Full name</label>
        <input id="tp-name" name="name" required maxLength={LIMITS.name} defaultValue={name} autoComplete="name" className={inputClass} />
        <p className={hintClass}>Printed on your students&apos; new certificates, so write it exactly as it should appear.</p>
      </div>

      <div>
        <label htmlFor="tp-phone" className={labelClass}>Phone / WhatsApp</label>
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
            id="tp-phone"
            name="localNumber"
            inputMode="tel"
            placeholder="991234567"
            defaultValue={phone.localNumber}
            className={inputClass}
          />
        </div>
        <label className="mt-2 flex items-start gap-2 text-sm text-brand-dark dark:text-white">
          <input type="checkbox" name="sharePhone" defaultChecked={profile.sharePhone} className="mt-1" />
          Let my students see this number
        </label>
      </div>

      <div>
        <label htmlFor="tp-speciality" className={labelClass}>What you teach</label>
        <input
          id="tp-speciality"
          name="speciality"
          maxLength={LIMITS.speciality}
          defaultValue={profile.speciality}
          placeholder="e.g. English for beginners, networking"
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="tp-qualifications" className={labelClass}>Qualifications and experience</label>
        <textarea
          id="tp-qualifications"
          name="qualifications"
          rows={3}
          maxLength={LIMITS.qualifications}
          defaultValue={profile.qualifications}
          placeholder="Diplomas, certificates, years of teaching"
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="tp-bio" className={labelClass}>About you</label>
        <textarea
          id="tp-bio"
          name="bio"
          rows={4}
          maxLength={LIMITS.bio}
          defaultValue={profile.bio}
          placeholder="A few words to introduce yourself to your students"
          className={inputClass}
        />
      </div>

      <fieldset>
        <legend className={labelClass}>Languages you speak</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {TEACHER_LANGUAGES.map((l) => (
            <label key={l} className="flex items-center gap-2 text-sm text-brand-dark dark:text-white">
              <input type="checkbox" name="languages" value={l} defaultChecked={profile.languages.includes(l)} />
              {languageNames([l], "en")}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="tp-availability" className={labelClass}>When students can reach you</label>
        <input
          id="tp-availability"
          name="availability"
          maxLength={LIMITS.availability}
          defaultValue={profile.availability}
          placeholder="e.g. Monday to Friday, 2 pm to 6 pm"
          className={inputClass}
        />
      </div>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-brand-red px-6 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
        >
          {pending ? "Saving..." : "Save my profile"}
        </button>
        {state && !pending && (
          <p role="status" className={`text-sm ${state.ok ? "text-status-good" : "text-status-critical"}`}>
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
