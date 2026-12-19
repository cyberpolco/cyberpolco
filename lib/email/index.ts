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
  // Extra mail headers, e.g. List-Unsubscribe on article notifications.
  headers?: Record<string, string>;
};

export async function sendEmail({ to, from: fromOverride, replyTo, subject, html: body, attachments, headers }: SendEmailInput) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = fromOverride ?? FROM;
  // Every email gets the same design: header, house-styled body, signature.
  const html = renderEmailLayout({ body, subject, from });

  if (!apiKey) {
    console.log("[email:dev-fallback] RESEND_API_KEY not set — logging instead of sending.");
    console.log({ to, replyTo, subject, html, headers, attachments: attachments?.map((a) => a.filename) });
    return { simulated: true };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to,
      subject,
      html,
      attachments,
      ...(replyTo ? { reply_to: replyTo } : {}),
      ...(headers ? { headers } : {}),
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Resend error (${res.status}): ${text}`);
  }

  return res.json();
}

// Resend's batch endpoint takes at most 100 emails per call, and the account
// allows a couple of requests a second — hence the chunking and the pause.
const BATCH_SIZE = 100;
const BATCH_PAUSE_MS = 600;

/**
 * Sends many individual emails (each recipient sees only their own address).
 * Returns how many were accepted; a failed chunk is logged and skipped so
 * one bad batch doesn't stop the rest.
 */
export async function sendEmailBatch(emails: Omit<SendEmailInput, "attachments">[]): Promise<{ sent: number; failed: number }> {
  const apiKey = process.env.RESEND_API_KEY;
  let sent = 0;
  let failed = 0;

  for (let i = 0; i < emails.length; i += BATCH_SIZE) {
    const chunk = emails.slice(i, i + BATCH_SIZE).map(({ to, from: fromOverride, replyTo, subject, html: body, headers }) => {
      const from = fromOverride ?? FROM;
      return {
        from,
        to,
        subject,
        html: renderEmailLayout({ body, subject, from }),
        ...(replyTo ? { reply_to: replyTo } : {}),
        ...(headers ? { headers } : {}),
      };
    });

    if (!apiKey) {
      console.log(`[email:dev-fallback] RESEND_API_KEY not set — logging ${chunk.length} batched emails instead of sending.`);
      console.log(chunk.map((e) => ({ to: e.to, subject: e.subject, headers: e.headers })));
      sent += chunk.length;
      continue;
    }

    if (i > 0) await new Promise((r) => setTimeout(r, BATCH_PAUSE_MS));
    try {
      const res = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(chunk),
      });
      if (!res.ok) throw new Error(`Resend batch error (${res.status}): ${await res.text()}`);
      sent += chunk.length;
    } catch (err) {
      console.error(err);
      failed += chunk.length;
    }
  }

  return { sent, failed };
}
