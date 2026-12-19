/**
 * SMS / WhatsApp sending — intentionally OFF until a provider is chosen
 * (company decision 2026-12-19: email now, SMS/WhatsApp later; it costs per
 * message). Every caller already goes through here, so turning it on means
 * implementing one provider below and setting its env vars — no caller
 * changes. Until then this logs and reports { sent: false }.
 *
 * Suggested providers: Africa's Talking (SMS, strong DRC/Namibia coverage),
 * Twilio (SMS + WhatsApp), or Meta's WhatsApp Cloud API. WhatsApp business
 * messages need a pre-approved template on Meta's side; the wording lives in
 * the "Donation thank-you — SMS / WhatsApp" template under Admin → Templates.
 */

export type TextChannel = "sms" | "whatsapp";

export type TextMessageResult = { sent: true; channel: TextChannel } | { sent: false; reason: string };

export function textMessagingEnabled(): boolean {
  return Boolean(process.env.TEXT_MESSAGING_PROVIDER);
}

// Strips HTML a template editor may have left in, since SMS is plain text.
export function toPlainText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>\s*/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function sendTextMessage(input: {
  to: string;
  body: string;
  channel: TextChannel;
}): Promise<TextMessageResult> {
  const provider = process.env.TEXT_MESSAGING_PROVIDER;
  if (!provider) {
    console.log(`[text-message:off] Would send ${input.channel} to ${input.to.slice(0, 7)}…: ${input.body.slice(0, 80)}`);
    return { sent: false, reason: "not_configured" };
  }

  // Implement the chosen provider here, e.g.:
  // if (provider === "africastalking") return sendViaAfricasTalking(input);
  console.error(`Unknown TEXT_MESSAGING_PROVIDER "${provider}" — no message sent.`);
  return { sent: false, reason: "unknown_provider" };
}
