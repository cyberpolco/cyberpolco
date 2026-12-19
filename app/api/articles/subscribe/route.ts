import { NextRequest, NextResponse } from "next/server";
import { articleSubscribeSchema } from "@/lib/validation/schemas";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { upsertPendingSubscriber } from "@/lib/db/article-subscribers";
import { sendTemplatedEmail } from "@/lib/email/templates";
import { BASE_URL } from "@/lib/seo";

// Every accepted request gets the same answer ("check your inbox"), whether
// the address is new, pending or already confirmed — so the form can't be
// used to find out who is on the list.
export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rate = await checkRateLimit(`article-subscribe:${ip}`, 5, 60_000);
  if (!rate.success) {
    return NextResponse.json({ error: "Too many requests. Please try again in a minute." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = articleSubscribeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  if (parsed.data.website) return NextResponse.json({ ok: true });

  const captchaOk = await verifyTurnstileToken(parsed.data.turnstileToken, ip);
  if (!captchaOk) {
    return NextResponse.json({ error: "CAPTCHA verification failed. Please try again." }, { status: 400 });
  }

  const { email, locale } = parsed.data;
  // One confirmation email per address per hour, however many IPs ask.
  const perAddress = await checkRateLimit(`article-subscribe-email:${email.toLowerCase()}`, 1, 60 * 60_000);
  if (!perAddress.success) return NextResponse.json({ ok: true });

  const subscriber = await upsertPendingSubscriber(email, locale);
  if (subscriber) {
    try {
      await sendTemplatedEmail({
        key: "article_subscribe_confirm",
        to: subscriber.email,
        locale,
        vars: { confirmUrl: `${BASE_URL}/${locale}/articles/subscribe/confirm?token=${subscriber.token}` },
      });
    } catch (err) {
      console.error("Failed to send article subscription confirmation:", err);
      return NextResponse.json({ error: "Could not send the confirmation email." }, { status: 502 });
    }
  }

  return NextResponse.json({ ok: true });
}
