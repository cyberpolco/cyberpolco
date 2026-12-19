/**
 * Sends transactional email via Resend when RESEND_API_KEY is configured.
 * Falls back to logging to the console so the app works end-to-end in local
 * development without any external account set up.
 */

import { renderEmailLayout } from "./layout";

// Every email the app sends is automated, so they all go out from noreply@
// (an alias of info@ — replies still land in the info@ inbox).
const FROM = "Cyber PolCo <noreply@cyberpolco.com>";

type SendEmailInput = {
  to: string | string[];
  // Overrides the default noreply@ sender — e.g. the co-founder's personal
  // donation thank-you. The signature footer follows the sender address.
  from?: string;
  // Where a reply goes — e.g. the visitor's address on a staff notification,
  // so hitting "Reply" in the inbox answers them directly.
  replyTo?: string;
  subject: string;
  html: string;
  // Resend takes attachment content as base64.
  attachments?: { filename: string; content: string }[];
};

export async function sendEmail({ to, from: fromOverride, replyTo, subject, html: body, attachments }: SendEmailInput) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = fromOverride ?? FROM;
  // Every email gets the same design: header, house-styled body, signature.
  const html = renderEmailLayout({ body, subject, from });

  if (!apiKey) {
    console.log("[email:dev-fallback] RESEND_API_KEY not set — logging instead of sending.");
    console.log({ to, replyTo, subject, html, attachments: attachments?.map((a) => a.filename) });
    return { simulated: true };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to, subject, html, attachments, ...(replyTo ? { reply_to: replyTo } : {}) }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Resend error (${res.status}): ${text}`);
  }

  return res.json();
}
