import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { stopPhone } from "@/lib/db/phone-consents";
import { markSmsDelivered } from "@/lib/db/phone-messages";
import { smsNotDelivered } from "@/lib/messaging/notify";
import { canonicalPhone } from "@/lib/validation/phone";

// "Sent", "Submitted" and "Buffered" only mean it's still on its way.
const NOT_DELIVERED = new Set(["Rejected", "Failed", "AbsentSubscriber", "Expired"]);

/**
 * Africa's Talking reports: delivery reports (id, status) and SMS opt-outs
 * (senderId, phoneNumber). They aren't signed, so the address they're sent to
 * carries a secret: see AFRICASTALKING_CALLBACK_SECRET in .env.example.
 */
export async function POST(req: NextRequest) {
  if (!hasSecret(req.nextUrl.searchParams.get("key") ?? "")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const form = new URLSearchParams(await req.text());
  const id = form.get("id");
  const status = form.get("status");

  if (id && status) {
    if (status === "Success") await markSmsDelivered(id);
    else if (NOT_DELIVERED.has(status)) await smsNotDelivered(id);
    return NextResponse.json({ ok: true });
  }

  if (form.has("senderId") && form.has("phoneNumber")) {
    // A "+" that wasn't encoded arrives as a space.
    const phone = canonicalPhone((form.get("phoneNumber") ?? "").replace(/^ /, "+"));
    if (phone) await stopPhone(phone);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Invalid report" }, { status: 400 });
}

function hasSecret(key: string): boolean {
  const secret = process.env.AFRICASTALKING_CALLBACK_SECRET;
  if (!secret) return false;
  const provided = Buffer.from(key);
  const expected = Buffer.from(secret);
  return provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
}
