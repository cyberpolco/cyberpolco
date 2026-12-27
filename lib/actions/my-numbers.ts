"use server";

import { revalidatePath } from "next/cache";
import { getSession, leaveEndedSession } from "@/lib/auth/rbac";
import { getPhoneConsent, setPhoneConsent } from "@/lib/db/phone-consents";
import { saveOwnNumbers } from "@/lib/db/users";
import { getPortalI18n } from "@/lib/i18n/portal";
import { myNumbers } from "@/lib/messaging/my-phone";
import { notifyByPhone } from "@/lib/messaging/notify";
import { effectiveNumbers, parseOwnNumbers } from "@/lib/messaging/own-numbers";
import { isOnWhatsapp } from "@/lib/messaging/text-message";
import { checkRateLimit } from "@/lib/rate-limit";

export type NumbersState = { ok: boolean; message: string } | null;

/** Always the signed-in person's own numbers: no id is taken from the form. */
export async function saveMyNumbersAction(_: NumbersState, formData: FormData): Promise<NumbersState> {
  const session = await getSession();
  if (!session) return leaveEndedSession();
  const { t } = await getPortalI18n();
  const n = t.numbers;

  const parsed = parseOwnNumbers(formData);
  if (!parsed.ok) return { ok: false, message: n.invalid(n[parsed.field]) };
  if (!(await checkRateLimit(`my-numbers:${session.userId}`, 5, 60 * 60_000)).success) {
    return { ok: false, message: n.tooMany };
  }
  const before = await myNumbers(session);
  if (!before) return { ok: false, message: n.failed };

  const { numbers } = parsed;
  if (numbers.whatsappPhone && numbers.whatsappPhone !== before.own.whatsappPhone) {
    if ((await isOnWhatsapp(numbers.whatsappPhone)) === false) return { ok: false, message: n.notOnWhatsapp };
  }
  await saveOwnNumbers(session.userId, numbers);

  // Someone with WhatsApp on keeps it on at their new number, unless that
  // number said no. The welcome message shows it works, and how to stop.
  const from = before.numbers.whatsapp;
  const to = effectiveNumbers(numbers, before.main).whatsapp;
  if (from && to && from !== to) {
    const [old, current] = await Promise.all([getPhoneConsent(from), getPhoneConsent(to)]);
    if (old?.status === "on" && (!current || current.status === "invited")) {
      await setPhoneConsent({ phone: to, status: "on", locale: old.locale, source: "portal" });
      await notifyByPhone({
        phone: to,
        template: "whatsapp_welcome_text",
        dedupeKey: `welcome:${to}:${Date.now()}`,
        audience: before.audience,
        vars: {},
      });
    }
  }
  revalidatePath("/admin", "layout");
  return { ok: true, message: n.saved };
}
