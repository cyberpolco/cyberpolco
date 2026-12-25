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

export type TeacherProfile = {
  speciality: string;
  qualifications: string;
  bio: string;
  languages: string[];
  availability: string;
  sharePhone: boolean;
};

export const EMPTY_TEACHER_PROFILE: TeacherProfile = {
  speciality: "",
  qualifications: "",
  bio: "",
  languages: [],
  availability: "",
  sharePhone: false,
};

/** Shared by the form and the check on the server. */
export const TEACHER_PROFILE_LIMITS = { name: 80, speciality: 120, qualifications: 500, bio: 600, availability: 200 };

const text = (label: string, max: number) =>
  z.string().trim().max(max, `${label}: ${max} characters at most.`);

const schema = z.object({
  // Printed on certificates, so on one line and never empty.
  name: text("Full name", TEACHER_PROFILE_LIMITS.name)
    .transform((v) => v.replace(/\s+/g, " "))
    .refine((v) => v.length >= 2, "Enter your full name."),
  speciality: text("What you teach", TEACHER_PROFILE_LIMITS.speciality),
  qualifications: text("Qualifications", TEACHER_PROFILE_LIMITS.qualifications),
  bio: text("About you", TEACHER_PROFILE_LIMITS.bio),
  availability: text("Availability", TEACHER_PROFILE_LIMITS.availability),
});

export type ParsedTeacherProfile =
  | { ok: true; name: string; phone: string | null; profile: TeacherProfile }
  | { ok: false; message: string };

export function parseTeacherProfile(formData: FormData): ParsedTeacherProfile {
  const field = (name: string) => String(formData.get(name) ?? "");
  const parsed = schema.safeParse({
    name: field("name"),
    speciality: field("speciality"),
    qualifications: field("qualifications"),
    bio: field("bio"),
    availability: field("availability"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  // No number at all is fine; the country code alone is just the default.
  let phone: string | null = null;
  if (field("localNumber").trim()) {
    const number = phoneInputSchema.safeParse({
      countryCode: field("countryCode"),
      localNumber: field("localNumber").replace(/\s+/g, ""),
    });
    if (!number.success) return { ok: false, message: number.error.issues[0].message };
    phone = composePhone(number.data.countryCode, number.data.localNumber);
  }

  const { name, ...about } = parsed.data;
  const chosen = formData.getAll("languages").map(String);
  return {
    ok: true,
    name,
    phone,
    profile: {
      ...about,
      languages: TEACHER_LANGUAGES.filter((l) => chosen.includes(l)),
      sharePhone: phone !== null && formData.get("sharePhone") === "on",
    },
  };
}
