/**
 * The two ways to reach a phone. Each is off until its env vars are set:
 *
 * - WhatsApp: our own small service on Fly.io (services/whatsapp), signed in
 *   as a linked device of the company number. WHATSAPP_GATEWAY_URL and
 *   WHATSAPP_GATEWAY_SECRET.
 * - SMS: Africa's Talking, only as a backup for urgent messages.
 *   AFRICASTALKING_USERNAME, AFRICASTALKING_API_KEY and, once registered,
 *   AFRICASTALKING_SENDER_ID. It reports back to app/api/messaging/sms-report.
 *
 * Moving to Meta's official WhatsApp API would only change this file (and
 * need Meta's approval of each message). Callers use ./notify, not this.
 */

// Short: some callers are pages someone is waiting on.
const TIMEOUT_MS = 6_000;

export function whatsappConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_GATEWAY_URL && process.env.WHATSAPP_GATEWAY_SECRET);
}

export function smsConfigured(): boolean {
  return Boolean(process.env.AFRICASTALKING_USERNAME && process.env.AFRICASTALKING_API_KEY);
}

// Strips HTML a template editor may have left in: these are plain text.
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

export async function callWhatsappGateway(path: string, init: { method?: "GET" | "POST"; body?: unknown } = {}): Promise<Response> {
  return fetch(new URL(path, process.env.WHATSAPP_GATEWAY_URL), {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_GATEWAY_SECRET}`,
      ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/**
 * Hands a message to the WhatsApp service, which reports back later
 * (app/api/messaging/callback). "unknown" = no answer in time: it may still
 * have been accepted, so sending an SMS now could reach the person twice.
 */
export async function queueWhatsapp(message: {
  id: string;
  to: string;
  body: string;
}): Promise<{ result: "queued" | "unknown" } | { result: "refused"; reason: string }> {
  try {
    const res = await callWhatsappGateway("/send", { method: "POST", body: message });
    if (res.ok) return { result: "queued" };
    return { result: "refused", reason: res.status === 503 ? "disconnected" : `gateway_${res.status}` };
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") return { result: "unknown" };
    return { result: "refused", reason: "gateway_unreachable" };
  }
}

/** Undefined when the service can't tell right now. */
export async function isOnWhatsapp(phone: string): Promise<boolean | undefined> {
  if (!whatsappConfigured()) return undefined;
  try {
    const res = await callWhatsappGateway("/check", { method: "POST", body: { phone } });
    if (!res.ok) return undefined;
    const { exists } = (await res.json()) as { exists?: unknown };
    return typeof exists === "boolean" ? exists : undefined;
  } catch {
    return undefined;
  }
}

type AfricasTalkingResponse = { SMSMessageData?: { Recipients?: { statusCode?: number; messageId?: string }[] } };

/**
 * Undefined unless Africa's Talking accepted the SMS (100-102). Accepted isn't
 * delivered: that comes later, in a report that quotes this id.
 */
export async function sendSms(message: { to: string; body: string }): Promise<{ smsId: string | null } | undefined> {
  const username = process.env.AFRICASTALKING_USERNAME ?? "";
  const host = username === "sandbox" ? "api.sandbox.africastalking.com" : "api.africastalking.com";
  const params = new URLSearchParams({ username, to: message.to, message: message.body });
  if (process.env.AFRICASTALKING_SENDER_ID) params.set("from", process.env.AFRICASTALKING_SENDER_ID);

  const res = await fetch(`https://${host}/version1/messaging`, {
    method: "POST",
    headers: {
      apiKey: process.env.AFRICASTALKING_API_KEY ?? "",
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) return undefined;
  const recipient = ((await res.json()) as AfricasTalkingResponse).SMSMessageData?.Recipients?.[0];
  const code = recipient?.statusCode;
  if (code === undefined || code < 100 || code > 102) return undefined;
  return { smsId: recipient?.messageId ?? null };
}
