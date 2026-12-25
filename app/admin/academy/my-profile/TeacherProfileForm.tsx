"use client";

import { startTransition, useActionState } from "react";
import {
  DAY_NAMES,
  languageNames,
  TEACHER_LANGUAGES,
  TEACHER_PROFILE_LIMITS as LIMITS,
  type TeacherDetails,
  type TeacherProfile,
  WEEK_DAYS,
} from "@/lib/academy/teacher-profile";
import TeacherDetailFields from "@/app/admin/academy/_components/TeacherDetailFields";
import { saveMyTeacherProfileAction } from "@/lib/actions/teacher-profile";

const labelClass = "mb-1 block text-sm font-medium text-brand-dark dark:text-white";
const inputClass =
  "w-full rounded-lg border border-black/10 px-4 py-2.5 outline-none focus:border-brand-blue dark:border-white/15 dark:bg-white/5 dark:text-white";
const timeClass =
  "rounded-lg border border-black/10 px-3 py-2 outline-none focus:border-brand-blue dark:border-white/15 dark:bg-white/5 dark:text-white";
const tickClass = "flex items-start gap-2 text-sm text-brand-dark dark:text-white";
const hintClass = "mt-1 text-xs text-brand-gray dark:text-white/60";

export default function TeacherProfileForm({
  details,
  profile,
  courses,
}: {
  details: Pick<TeacherDetails, "name" | "phone">;
  profile: TeacherProfile;
  /** The course catalog. */
  courses: { id: string; title: string }[];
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
      <TeacherDetailFields details={{ ...details, qualifications: profile.qualifications }} locked={profile.ownChanges} oneTime />

      <div>
        <label className="flex items-start gap-2 text-sm text-brand-dark dark:text-white">
          <input type="checkbox" name="sharePhone" defaultChecked={profile.sharePhone} className="mt-1" />
          Let my students see my phone number
        </label>
      </div>

      <fieldset>
        <legend className={labelClass}>What you teach (choose one or more)</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {courses.map((c) => (
            <label key={c.id} className={tickClass}>
              <input type="checkbox" name="teaches" value={c.id} defaultChecked={profile.teaches.includes(c.id)} className="mt-1" />
              {c.title}
            </label>
          ))}
        </div>
        {courses.length === 0 && <p className={hintClass}>There are no courses in the catalog yet.</p>}
      </fieldset>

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

      <fieldset>
        <legend className={labelClass}>When students can reach you</legend>
        <div className="space-y-2">
          {WEEK_DAYS.map((d) => (
            <div key={d} className="group flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2 text-sm text-brand-dark dark:text-white">
              <label className="flex w-32 items-center gap-2">
                <input type="checkbox" name="availableDays" value={d} defaultChecked={d in profile.availableHours} />
                {DAY_NAMES.en[d]}
              </label>
              {/* Only shown once the day is ticked. */}
              <span className="hidden items-center gap-2 group-has-[:checked]:flex">
                <input
                  type="time"
                  name={`from_${d}`}
                  aria-label={`${DAY_NAMES.en[d]}, from`}
                  defaultValue={profile.availableHours[d]?.from}
                  className={timeClass}
                />
                to
                <input
                  type="time"
                  name={`to_${d}`}
                  aria-label={`${DAY_NAMES.en[d]}, to`}
                  defaultValue={profile.availableHours[d]?.to}
                  className={timeClass}
                />
              </span>
            </div>
          ))}
        </div>
        <p className={hintClass}>Tick a day to set its time.</p>
      </fieldset>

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
