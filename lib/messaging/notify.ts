import { getPhoneConsent } from "@/lib/db/phone-consents";
import { createPhoneMessage, markSentBySms, markSmsFailed, settlePhoneMessage } from "@/lib/db/phone-messages";
import { getSettings, type WhatsappMode } from "@/lib/db/settings";
import { renderTemplate } from "@/lib/email/templates";
import type { TemplateKey } from "@/lib/email/template-registry";
import { reportProblem } from "@/lib/problems/report";
import { getOwnNumbers, type NumbersOwner } from "@/lib/db/users";
import { effectiveNumbers } from "./own-numbers";
import { queueWhatsapp, sendSms, smsConfigured, toPlainText, whatsappConfigured } from "./text-message";

type Locale = "fr" | "en";
type Audience = "staff" | "client";

export type PhoneNotification = {
  /** Their main number: used unless `owner` chose another one. */
  phone: string | null | undefined;
  /** Whose WhatsApp and SMS numbers to use, if they set them in their account. */
  owner?: NumbersOwner;
  template: Extract<TemplateKey, `${string}_text`>;
  /** Plain text, not HTML-escaped. A function when dates or amounts depend on the language. */
  vars: Record<string, string> | ((locale: Locale) => Record<string, string>);
  /** Names the event, e.g. "due:<kit>:<date>": the same key is only sent once. */
  dedupeKey: string;
  audience?: Audience;
  /** Falls back to SMS when WhatsApp fails. */
  urgent?: boolean;
  /** They agreed to this one message only (a donor), in this language. */
  agreedOnceIn?: Locale;
};

const STOP_LINE: Record<Locale, string> = {
  fr: "Répondez STOP pour ne plus recevoir ces messages.",
  en: "Reply STOP to stop these messages.",
};

function modeAllows(mode: WhatsappMode, audience: Audience): boolean {
  return mode === "all" || (mode === "staff" && audience === "staff");
}

/** Whether to offer WhatsApp to these people at all right now. */
export async function whatsappOffered(audience: Audience): Promise<boolean> {
  return whatsappConfigured() && modeAllows((await getSettings()).whatsappMode, audience);
}

/**
 * Sends a short WhatsApp message next to an email, if the person agreed to
 * it. Never throws and never replaces the email: whatever happens here, the
 * email, payment or page it goes with carries on.
 */
export async function notifyByPhone(input: PhoneNotification): Promise<void> {
  try {
    if (!(await whatsappOffered(input.audience ?? "client"))) return;
    const numbers = effectiveNumbers(input.owner && (await getOwnNumbers(input.owner)), input.phone);
    const phone = numbers.whatsapp;
    if (!phone) return;

    const consent = await getPhoneConsent(phone);
    if (consent?.status === "off") return;
    const locale = input.agreedOnceIn ?? (consent?.status === "on" ? consent.locale : undefined);
    if (!locale) return;

    const vars = typeof input.vars === "function" ? input.vars(locale) : input.vars;
    const { html } = await renderTemplate(input.template, locale, vars);
    const body = toPlainText(html);
    const message = await createPhoneMessage({
      dedupeKey: input.dedupeKey,
      phone,
      smsPhone: numbers.sms ?? null,
      template: input.template,
      body,
      urgent: input.urgent ?? false,
    });
    if (!message) return;

    const outcome = await queueWhatsapp({ id: message.id, to: phone, body: `${body}\n\n${STOP_LINE[locale]}` });
    if (outcome.result === "refused") await phoneMessageFailed(message.id, outcome.reason);
  } catch (err) {
    console.error(`Failed to send phone notification ${input.dedupeKey}:`, err);
  }
}

/**
 * WhatsApp didn't work: urgent messages go by SMS instead, once, however many
 * times the failure is reported. `smsAllowed` is false when it's too late for
 * the message to still be true ("due today").
 */
export async function phoneMessageFailed(id: string, reason: string, smsAllowed = true): Promise<void> {
  const message = await settlePhoneMessage(id, { status: "failed", reason });
  if (!message?.urgent) return;

  if (smsAllowed && smsConfigured()) {
    try {
      const to = message.smsPhone ?? message.phone;
      // They may have opted out by SMS, on a number that isn't their WhatsApp one.
      if ((await getPhoneConsent(to))?.status === "off") return;
      const sms = await sendSms({ to, body: message.body });
      if (sms) return await markSentBySms(message.id, sms.smsId);
    } catch (err) {
      console.error(`SMS backup failed for phone message ${message.id}:`, err);
    }
  }
  await reportUnreached(message.id, "WhatsApp failed and no SMS went out. The reminder was also sent by email.");
}

/** The phone network couldn't deliver an SMS that Africa's Talking had accepted. */
export async function smsNotDelivered(smsId: string): Promise<void> {
  const id = await markSmsFailed(smsId);
  if (id) await reportUnreached(id, "WhatsApp failed and the SMS wasn't delivered. The reminder was also sent by email.");
}

async function reportUnreached(id: string, details: string): Promise<void> {
  await reportProblem({
    key: `phone-message:${id}`,
    severity: "daily",
    title: "A payment reminder didn't reach a client's phone",
    details,
    link: "/admin/whatsapp",
  });
}
