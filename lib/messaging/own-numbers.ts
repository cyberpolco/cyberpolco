import { canonicalPhone } from "@/lib/validation/phone";

/** Numbers someone chose for one use each. Null = their main phone number. */
export type OwnNumbers = { momoPhone: string | null; smsPhone: string | null; whatsappPhone: string | null };

export const OWN_NUMBER_FIELDS = ["momoPhone", "smsPhone", "whatsappPhone"] as const;
export type OwnNumberField = (typeof OWN_NUMBER_FIELDS)[number];

/** Reads the three fields; an empty one means "use my main number". */
export function parseOwnNumbers(
  formData: FormData
): { ok: true; numbers: OwnNumbers } | { ok: false; field: OwnNumberField } {
  const numbers: OwnNumbers = { momoPhone: null, smsPhone: null, whatsappPhone: null };
  for (const field of OWN_NUMBER_FIELDS) {
    const typed = String(formData.get(field) ?? "").trim();
    if (!typed) continue;
    const phone = canonicalPhone(typed);
    if (!phone) return { ok: false, field };
    numbers[field] = phone;
  }
  return { ok: true, numbers };
}

/** The usable number for each use, falling back to the main one. */
export function effectiveNumbers(own: OwnNumbers | undefined, main: string | null | undefined) {
  const pick = (number: string | null | undefined) => canonicalPhone(number ?? main);
  return { momo: pick(own?.momoPhone), sms: pick(own?.smsPhone), whatsapp: pick(own?.whatsappPhone) };
}
