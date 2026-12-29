"use client";

import { startTransition, useActionState, type ReactNode } from "react";
import { BookOpen, CalendarClock, IdCard, Languages, MessageSquareText, type LucideIcon } from "lucide-react";
import {
  DAY_NAMES,
  languageNames,
  TEACHER_LANGUAGES,
  TEACHER_PROFILE_LIMITS as LIMITS,
  type TeacherDetails,
  type TeacherProfile,
  WEEK_DAYS,
} from "@/lib/academy/teacher-profile";
import { profileCard } from "@/app/admin/academy/_components/ProfileParts";
import TeacherDetailFields from "@/app/admin/academy/_components/TeacherDetailFields";
import { saveMyTeacherProfileAction } from "@/lib/actions/teacher-profile";

const timeClass =
  "min-w-0 rounded-lg border border-black/10 px-2 py-2 outline-none focus:border-brand-blue dark:border-white/15 dark:bg-white/5 dark:text-white";
const choiceClass =
  "flex min-h-11 cursor-pointer items-center gap-2.5 border border-black/10 px-4 py-2 text-sm text-brand-dark transition-colors hover:border-brand-blue/50 has-[:checked]:border-brand-blue has-[:checked]:bg-brand-blue/5 has-[:checked]:font-medium dark:border-white/15 dark:text-white dark:has-[:checked]:bg-brand-blue/15";
const boxClass = "h-4 w-4 shrink-0 accent-brand-blue";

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
      className="mt-4 space-y-4"
    >
      <div className="gap-4 space-y-4 lg:columns-2 *:break-inside-avoid">
        <Card icon={IdCard} title="Your details">
          <div className="space-y-4">
            <TeacherDetailFields
              details={{ ...details, qualifications: profile.qualifications }}
              locked={profile.ownChanges}
              oneTime
            />
            <label className={`${choiceClass} rounded-xl`}>
              <input type="checkbox" name="sharePhone" defaultChecked={profile.sharePhone} className={boxClass} />
              Let my students see my phone number
            </label>
          </div>
        </Card>

        <Card icon={BookOpen} title="What you teach" hint="Choose one or more courses from our catalog.">
          <div className="space-y-2">
            {courses.map((c) => (
              <label key={c.id} className={`${choiceClass} rounded-xl`}>
                <input
                  type="checkbox"
                  name="teaches"
                  value={c.id}
                  defaultChecked={profile.teaches.includes(c.id)}
                  className={boxClass}
                />
                {c.title}
              </label>
            ))}
          </div>
          {courses.length === 0 && (
            <p className="text-sm text-brand-gray dark:text-white/60">There are no courses in the catalog yet.</p>
          )}
        </Card>

        <Card icon={MessageSquareText} title="About you">
          <textarea
            name="bio"
            aria-label="About you"
            rows={4}
            maxLength={LIMITS.bio}
            defaultValue={profile.bio}
            placeholder="A few words to introduce yourself to your students"
            className="w-full rounded-lg border border-black/10 px-4 py-2.5 outline-none focus:border-brand-blue dark:border-white/15 dark:bg-white/5 dark:text-white"
          />
        </Card>

        <Card icon={Languages} title="Languages you speak">
          <div className="flex flex-wrap gap-2">
            {TEACHER_LANGUAGES.map((l) => (
              <label key={l} className={`${choiceClass} rounded-full`}>
                <input
                  type="checkbox"
                  name="languages"
                  value={l}
                  defaultChecked={profile.languages.includes(l)}
                  className={boxClass}
                />
                {languageNames([l], "en")}
              </label>
            ))}
          </div>
        </Card>

        <Card icon={CalendarClock} title="When students can reach you" hint="Tick a day to set its time, in Kinshasa time.">
          <div className="divide-y divide-black/5 dark:divide-white/10">
            {WEEK_DAYS.map((d) => (
              <div
                key={d}
                className="group flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2 py-1.5 text-sm text-brand-dark dark:text-white"
              >
                <label className="flex min-h-9 w-32 cursor-pointer items-center gap-2.5 has-[:checked]:font-medium">
                  <input
                    type="checkbox"
                    name="availableDays"
                    value={d}
                    defaultChecked={d in profile.availableHours}
                    className={boxClass}
                  />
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
        </Card>

      </div>

      {state && !pending && (
        <p role="status" className={`px-1 text-sm ${state.ok ? "text-status-good" : "text-status-critical"}`}>
          {state.message}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="min-h-12 w-full rounded-full sm:w-auto sm:px-10 bg-brand-red px-6 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
      >
        {pending ? "Saving..." : "Save my profile"}
      </button>
    </form>
  );
}

function Card({
  icon: Icon,
  title,
  hint,
  children,
}: {
  icon: LucideIcon;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className={profileCard}>
      <legend className="sr-only">{title}</legend>
      <div className="mb-3 flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-blue/10 text-brand-blue">
          <Icon size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p aria-hidden="true" className="text-sm font-semibold text-brand-dark dark:text-white">{title}</p>
          {hint && <p className="text-xs text-brand-gray dark:text-white/60">{hint}</p>}
        </div>
      </div>
      {children}
    </fieldset>
  );
}
