"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity/log";
import { getSession, leaveEndedSession, requireRole } from "@/lib/auth/rbac";
import { setPhoneConsent } from "@/lib/db/phone-consents";
import { getSettings, saveSettings, type WhatsappMode } from "@/lib/db/settings";
import { getPortalLocale } from "@/lib/i18n/portal";
import { inviteToWhatsapp } from "@/lib/messaging/invite";
import { myNotificationPhone } from "@/lib/messaging/my-phone";
import { notifyByPhone, whatsappOffered } from "@/lib/messaging/notify";
import { callWhatsappGateway, whatsappConfigured } from "@/lib/messaging/text-message";
import { checkRateLimit } from "@/lib/rate-limit";

/** Someone turns WhatsApp on or off for the number on their own account. */
export async function setWhatsappAction(formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session) return leaveEndedSession();
  // The number comes from their account, never from the browser.
  const mine = await myNotificationPhone(session);
  if (!mine?.phone) return;

  const on = formData.get("choice") === "on";
  // Turning it off always works; turning it on sends a message each time.
  if (on) {
    if (!whatsappConfigured()) return;
    if (!(await checkRateLimit(`whatsapp-on:${session.userId}`, 5, 60 * 60_000)).success) return;
  }

  // Staff alerts have always been in French, even though the admin is in English.
  const locale = mine.audience === "staff" ? "fr" : await getPortalLocale();
  await setPhoneConsent({ phone: mine.phone, status: on ? "on" : "off", locale, source: "portal" });
  // Sends nothing while messages are paused; the choice still counts later.
  if (on) {
    await notifyByPhone({
      phone: mine.phone,
      template: "whatsapp_welcome_text",
      dedupeKey: `welcome:${mine.phone}:${Date.now()}`,
      audience: mine.audience,
      vars: {},
    });
  }
  revalidatePath("/admin", "layout");
}

const MODES: WhatsappMode[] = ["off", "staff", "all"];

export async function setWhatsappModeAction(formData: FormData): Promise<void> {
  const session = await requireRole(["super_admin"]);
  const mode = MODES.find((m) => m === formData.get("mode"));
  if (!mode) return;
  await saveSettings({ ...(await getSettings()), whatsappMode: mode });
  await logActivity(session, "whatsapp.mode_changed", { details: mode });
  revalidatePath("/admin/whatsapp");
  revalidatePath("/[locale]/donate", "page");
}

export async function unlinkWhatsappAction(): Promise<void> {
  const session = await requireRole(["super_admin"]);
  try {
    const res = await callWhatsappGateway("/logout", { method: "POST" });
    if (res.ok) await logActivity(session, "whatsapp.unlinked");
  } catch (err) {
    console.error("Failed to unlink WhatsApp:", err);
  }
  revalidatePath("/admin/whatsapp");
}

export async function inviteToWhatsappAction(): Promise<{ sent: number; failed: number } | { error: string }> {
  const session = await requireRole(["super_admin"]);
  if (!(await whatsappOffered("client"))) return { error: "Set WhatsApp to “Everyone who agreed” first." };
  const result = await inviteToWhatsapp();
  await logActivity(session, "whatsapp.invited", { details: `${result.sent} sent, ${result.failed} failed` });
  revalidatePath("/admin/whatsapp");
  return result;
}
