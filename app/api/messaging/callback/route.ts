import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { stopPhone } from "@/lib/db/phone-consents";
import { settlePhoneMessage } from "@/lib/db/phone-messages";
import { phoneMessageFailed } from "@/lib/messaging/notify";
import { canonicalPhone } from "@/lib/validation/phone";
import { isValidGatewayReport } from "@/lib/messaging/signature";
import { reportProblem } from "@/lib/problems/report";

const reportSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("sent"), id: z.string() }),
  z.object({ type: z.literal("failed"), id: z.string(), reason: z.string().max(60) }),
  z.object({ type: z.literal("stop"), phone: z.string() }),
  // Signed out: the phone has to be linked again. Not sent for brief drops.
  z.object({ type: z.literal("disconnected") }),
]);

const STOP_REPLY = {
  fr: "C'est noté : vous ne recevrez plus de notifications ici. Vos e-mails continuent. Vous pouvez les réactiver dans votre espace.",
  en: "Done: you won't get notifications here any more. Your emails continue. You can turn them back on in your account.",
};

/** Reports from the WhatsApp service on Fly.io (services/whatsapp). */
export async function POST(req: NextRequest) {
  const body = await req.text();
  if (!isValidGatewayReport(req.headers, body, new Date())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    json = null;
  }
  const parsed = reportSchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "Invalid report" }, { status: 400 });
  const report = parsed.data;

  switch (report.type) {
    case "sent":
      await settlePhoneMessage(report.id, { status: "sent" });
      break;
    case "failed":
      await phoneMessageFailed(report.id, report.reason);
      break;
    case "stop": {
      const phone = canonicalPhone(report.phone);
      const locale = phone ? await stopPhone(phone) : undefined;
      // The service sends `reply` back to them. Nothing for ordinary chats.
      return NextResponse.json({ ok: true, reply: locale ? STOP_REPLY[locale] : null });
    }
    case "disconnected":
      await reportProblem({
        key: "whatsapp:disconnected",
        severity: "urgent",
        title: "WhatsApp notifications are disconnected",
        details:
          "WhatsApp signed the service out, so no messages are going out. Emails still work. Check that the number still works on the phone, then link it again.",
        link: "/admin/whatsapp",
      });
  }
  return NextResponse.json({ ok: true });
}
