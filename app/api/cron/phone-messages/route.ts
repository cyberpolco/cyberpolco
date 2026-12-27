import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/auth/cron";
import { clearOldPhoneMessageBodies, getUnreportedPhoneMessages } from "@/lib/db/phone-messages";
import { getSettings } from "@/lib/db/settings";
import { getGatewayStatus } from "@/lib/messaging/gateway-status";
import { phoneMessageFailed } from "@/lib/messaging/notify";
import { reportIfJobFails } from "@/lib/problems/cron";
import { reportProblem } from "@/lib/problems/report";

// The WhatsApp service gives up on a message after 1 hour, so past this it
// can no longer go out late and arrive next to the SMS.
const GIVE_UP_MS = 70 * 60_000;
// "Due today" is no longer true the next day.
const SMS_MAX_AGE_MS = 12 * 60 * 60_000;

/**
 * Daily (see vercel.json), after the Starlink reminders: settles messages the
 * WhatsApp service never reported on, empties old message texts, and checks
 * that the service is still running.
 */
export async function GET(req: NextRequest) {
  if (!isAuthorizedCronRequest(req.headers)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return reportIfJobFails("Phone messages", async () => {
    const now = new Date();
    const unreported = await getUnreportedPhoneMessages(new Date(now.getTime() - GIVE_UP_MS));
    for (const message of unreported) {
      const age = now.getTime() - new Date(message.createdAt).getTime();
      await phoneMessageFailed(message.id, "no_report", age < SMS_MAX_AGE_MS);
    }
    const cleared = await clearOldPhoneMessageBodies(now);

    // When the whole service is down, it can't report that itself.
    const { state } = await getGatewayStatus();
    if ((state === "unreachable" || state === "linking") && (await getSettings()).whatsappMode !== "off") {
      await reportProblem({
        key: "whatsapp:disconnected",
        severity: "urgent",
        title: "WhatsApp notifications aren't going out",
        details: "The WhatsApp service is down or no longer linked to the phone. Emails still work.",
        link: "/admin/whatsapp",
      });
    }
    return NextResponse.json({ ok: true, unreported: unreported.length, cleared });
  });
}
