import { z } from "zod";
import type { PortalLocale } from "@/lib/i18n/portal-messages";
import { composePhone, phoneInputSchema } from "@/lib/validation/phone";

export const TEACHER_LANGUAGES = ["fr", "en", "sw", "ln", "kg", "lua"] as const;
export type TeacherLanguage = (typeof TEACHER_LANGUAGES)[number];

const LANGUAGE_NAMES: Record<PortalLocale, Record<TeacherLanguage, string>> = {
  en: { fr: "French", en: "English", sw: "Swahili", ln: "Lingala", kg: "Kikongo", lua: "Tshiluba" },
  fr: { fr: "Français", en: "Anglais", sw: "Swahili", ln: "Lingala", kg: "Kikongo", lua: "Tshiluba" },
};

export function languageNames(codes: string[], locale: PortalLocale): string {
  return TEACHER_LANGUAGES.filter((l) => codes.includes(l))
    .map((l) => LANGUAGE_NAMES[locale][l])
    .join(", ");
}

export const WEEK_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type WeekDay = (typeof WEEK_DAYS)[number];

export const DAY_NAMES: Record<PortalLocale, Record<WeekDay, string>> = {
  en: { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" },
  fr: { mon: "Lundi", tue: "Mardi", wed: "Mercredi", thu: "Jeudi", fri: "Vendredi", sat: "Samedi", sun: "Dimanche" },
};

/** The days students can reach a teacher, each with its own time ("14:00"). */
export type AvailableHours = Partial<Record<WeekDay, { from: string; to: string }>>;

/** "Monday, Friday · 14:00 – 18:00", one line per different time, or "". */
export function availabilityText(hours: AvailableHours, locale: PortalLocale): string {
  const daysByTime = new Map<string, string[]>();
  for (const day of WEEK_DAYS) {
    const time = hours[day];
    if (!time) continue;
    const key = `${time.from} – ${time.to}`;
    daysByTime.set(key, [...(daysByTime.get(key) ?? []), DAY_NAMES[locale][day]]);
  }
  return [...daysByTime].map(([time, days]) => `${days.join(", ")} · ${time}`).join("\n");
}

/**
 * Details a teacher can change once themselves. After that only a super admin
 * can, on the Teachers page (or in Users).
 */
export const ONE_TIME_FIELDS = ["name", "phone", "qualifications"] as const;
export type OneTimeField = (typeof ONE_TIME_FIELDS)[number];

export type TeacherDetails = { name: string | null; phone: string | null; qualifications: string };

export type TeacherProfile = {
  /** Ids of the catalog courses they teach. Informative: a super admin decides what they can open. */
  teaches: string[];
  qualifications: string;
  bio: string;
  languages: string[];
  availableHours: AvailableHours;
  sharePhone: boolean;
  /** The one-time details already used up. */
  ownChanges: string[];
};

export const EMPTY_TEACHER_PROFILE: TeacherProfile = {
  teaches: [],
  qualifications: "",
  bio: "",
  languages: [],
  availableHours: {},
  sharePhone: false,
  ownChanges: [],
};

/** Shared by the form and the check on the server. */
export const TEACHER_PROFILE_LIMITS = { name: 80, qualifications: 500, bio: 600 };

const text = (label: string, max: number) =>
  z.string().trim().max(max, `${label}: ${max} characters at most.`);

const detailSchemas = {
  // Printed on certificates, so on one line and never empty.
  name: text("Full name", TEACHER_PROFILE_LIMITS.name)
    .transform((v) => v.replace(/\s+/g, " "))
    .refine((v) => v.length >= 2, "Enter your full name."),
  qualifications: text("Qualifications", TEACHER_PROFILE_LIMITS.qualifications),
};

const bioSchema = text("About you", TEACHER_PROFILE_LIMITS.bio);
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

type Fail = { ok: false; message: string };
const fail = (error: z.ZodError): Fail => ({ ok: false, message: error.issues[0].message });
const field = (formData: FormData, name: string) => String(formData.get(name) ?? "");

/** Reads the one-time details; a locked one keeps its current value, whatever was sent. */
export function parseTeacherDetails(
  formData: FormData,
  current: TeacherDetails,
  locked: string[] = []
): Fail | { ok: true; details: TeacherDetails; changed: OneTimeField[] } {
  const details = { ...current };

  if (!locked.includes("name")) {
    const name = detailSchemas.name.safeParse(field(formData, "name"));
    if (!name.success) return fail(name.error);
    details.name = name.data;
  }
  if (!locked.includes("qualifications")) {
    const qualifications = detailSchemas.qualifications.safeParse(field(formData, "qualifications"));
    if (!qualifications.success) return fail(qualifications.error);
    details.qualifications = qualifications.data;
  }
  if (!locked.includes("phone")) {
    // No number at all is fine; the country code alone is just the default.
    details.phone = null;
    if (field(formData, "localNumber").trim()) {
      const number = phoneInputSchema.safeParse({
        countryCode: field(formData, "countryCode"),
        localNumber: field(formData, "localNumber").replace(/\s+/g, ""),
      });
      if (!number.success) return fail(number.error);
      details.phone = composePhone(number.data.countryCode, number.data.localNumber);
    }
  }
  return { ok: true, details, changed: ONE_TIME_FIELDS.filter((f) => details[f] !== current[f]) };
}

export type ParsedTeacherProfile =
  | Fail
  | { ok: true; name: string | null; phone: string | null; changed: OneTimeField[]; profile: TeacherProfile };

/** The teacher's own form. What they change here of the one-time details is locked from then on. */
export function parseTeacherProfile(
  formData: FormData,
  current: TeacherDetails,
  ownChanges: string[],
  catalogIds: string[]
): ParsedTeacherProfile {
  const parsed = parseTeacherDetails(formData, current, ownChanges);
  if (!parsed.ok) return parsed;
  const bio = bioSchema.safeParse(field(formData, "bio"));
  if (!bio.success) return fail(bio.error);

  const teaches = catalogIds.filter((id) => formData.getAll("teaches").includes(id));
  if (catalogIds.length > 0 && teaches.length === 0) {
    return { ok: false, message: "Choose at least one course you teach." };
  }

  const availableHours: AvailableHours = {};
  for (const day of WEEK_DAYS) {
    // The times of a day that isn't ticked are ignored.
    if (!formData.getAll("availableDays").includes(day)) continue;
    const from = field(formData, `from_${day}`);
    const to = field(formData, `to_${day}`);
    if (!TIME_PATTERN.test(from) || !TIME_PATTERN.test(to)) {
      return { ok: false, message: `${DAY_NAMES.en[day]}: choose a start and an end time.` };
    }
    if (from >= to) return { ok: false, message: `${DAY_NAMES.en[day]}: the end time must be after the start time.` };
    availableHours[day] = { from, to };
  }

  const { name, phone, qualifications } = parsed.details;
  const chosen = formData.getAll("languages").map(String);
  return {
    ok: true,
    name,
    phone,
    changed: parsed.changed,
    profile: {
      teaches,
      bio: bio.data,
      availableHours,
      qualifications,
      languages: TEACHER_LANGUAGES.filter((l) => chosen.includes(l)),
      sharePhone: phone !== null && formData.get("sharePhone") === "on",
      ownChanges: [...ownChanges, ...parsed.changed],
    },
  };
}
