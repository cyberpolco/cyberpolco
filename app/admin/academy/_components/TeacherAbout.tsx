import { availabilityText, languageNames, type TeacherProfile } from "@/lib/academy/teacher-profile";
import type { AcademyCourse } from "@/lib/db/academy";
import { PORTAL_MESSAGES, type PortalLocale } from "@/lib/i18n/portal-messages";

/** What a teacher wrote about themselves; empty fields are left out. */
export default function TeacherAbout({
  profile,
  courses,
  phone,
  locale,
}: {
  profile: TeacherProfile;
  /** The course catalog, for the titles of what they teach. */
  courses: Pick<AcademyCourse, "id" | "fr" | "en">[];
  /** Pass it only if the reader may see it. */
  phone: string | null;
  locale: PortalLocale;
}) {
  const t = PORTAL_MESSAGES[locale].teacherAbout;
  const rows = [
    [t.speciality, courses.filter((c) => profile.teaches.includes(c.id)).map((c) => c[locale].title).join(", ")],
    [t.qualifications, profile.qualifications],
    [t.bio, profile.bio],
    [t.languages, languageNames(profile.languages, locale)],
    [t.availability, availabilityText(profile.availableHours, locale)],
    [t.phone, phone],
  ].filter(([, value]) => value);
  if (rows.length === 0) return null;

  return (
    <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-brand-gray dark:text-white/60">{label}</dt>
          <dd className="whitespace-pre-line break-words text-brand-dark dark:text-white">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
