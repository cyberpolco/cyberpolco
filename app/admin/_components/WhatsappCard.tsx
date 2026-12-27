import { MessageCircle } from "lucide-react";
import { getSession } from "@/lib/auth/rbac";
import { getPhoneConsent } from "@/lib/db/phone-consents";
import { setWhatsappAction } from "@/lib/actions/whatsapp";
import { getPortalI18n } from "@/lib/i18n/portal";
import { myNotificationPhone } from "@/lib/messaging/my-phone";
import { whatsappOffered } from "@/lib/messaging/notify";
import { smsConfigured } from "@/lib/messaging/text-message";
import SubmitButton from "./SubmitButton";

/**
 * Asks whether to send notifications by WhatsApp too, then becomes an on/off
 * switch. Shows nothing while WhatsApp is switched off for these people.
 */
export default async function WhatsappCard({ onlyIfUnanswered = false }: { onlyIfUnanswered?: boolean }) {
  const session = await getSession();
  const mine = session ? await myNotificationPhone(session) : undefined;
  if (!mine || !(await whatsappOffered(mine.audience))) return null;

  const status = (await getPhoneConsent(mine.phone))?.status;
  const answered = status === "on" || status === "off";
  if (answered && onlyIfUnanswered) return null;

  const { t } = await getPortalI18n();
  const w = t.whatsapp;
  const on = status === "on";
  // Only Starlink payment reminders ever fall back to SMS.
  const mentionSms = session?.viewerType === "starlink_client" && smsConfigured();

  return (
    <section className="mt-5 flex flex-col gap-4 rounded-2xl border border-black/5 bg-white p-5 dark:border-white/10 dark:bg-brand-dark-2 sm:flex-row sm:items-center">
      <MessageCircle size={22} className="shrink-0 text-status-good" aria-hidden />
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold text-brand-dark dark:text-white">
          {answered ? (on ? w.isOn : w.isOff) : w.question}
        </h2>
        <p className="mt-0.5 text-sm text-brand-gray dark:text-white/70">
          {on ? w.onBody(mine.phone) : w.offBody(mine.phone)}
          {mentionSms && ` ${w.sms}`}
        </p>
      </div>
      <form action={setWhatsappAction} className="flex shrink-0 gap-2">
        {!on && (
          <SubmitButton name="choice" value="on" variant="subtle" pendingLabel={t.common.saving}>
            {answered ? w.turnOn : w.yes}
          </SubmitButton>
        )}
        {(on || !answered) && (
          <SubmitButton name="choice" value="off" variant="subtle" pendingLabel={t.common.saving}>
            {on ? w.turnOff : w.no}
          </SubmitButton>
        )}
      </form>
    </section>
  );
}
