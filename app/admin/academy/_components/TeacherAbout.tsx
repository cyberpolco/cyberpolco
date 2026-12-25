import { languageNames, type TeacherProfile } from "@/lib/academy/teacher-profile";
import { PORTAL_MESSAGES, type PortalLocale } from "@/lib/i18n/portal-messages";

/** What a teacher wrote about themselves; empty fields are left out. */
export default function TeacherAbout({
  profile,
  phone,
  locale,
}: {
  profile: TeacherProfile;
  /** Pass it only if the reader may see it. */
  phone: string | null;
  locale: PortalLocale;
}) {
  const t = PORTAL_MESSAGES[locale].teacherAbout;
  const rows = [
    [t.speciality, profile.speciality],
    [t.qualifications, profile.qualifications],
    [t.bio, profile.bio],
    [t.languages, languageNames(profile.languages, locale)],
    [t.availability, profile.availability],
    [t.phone, phone],
  ].filter(([, value]) => value);
  if (rows.length === 0) return null;

  return (
    <dl className="mt-3 space-y-3 text-sm">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-brand-gray dark:text-white/60">{label}</dt>
          <dd className="whitespace-pre-line break-words text-brand-dark dark:text-white">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
