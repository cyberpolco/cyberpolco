import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/auth/cron";
import { sendDueArticleNotifications } from "@/lib/articles/notify-subscribers";
import { deleteStaleSubscribers } from "@/lib/db/article-subscribers";
import { reportIfJobFails } from "@/lib/problems/cron";

// A big list is sent in chunks with a pause between them (lib/email).
export const maxDuration = 300;

/**
 * Daily (see vercel.json): emails subscribers about scheduled articles whose
 * publish date has arrived and that staff asked to send. Articles published
 * straight away are sent from the save action; this catches the rest, and
 * anything a failed run left behind is never resent (claimed first).
 * Also drops stale unconfirmed/unsubscribed addresses (privacy policy).
 */
export async function GET(req: NextRequest) {
  if (!isAuthorizedCronRequest(req.headers)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return reportIfJobFails("article emails", runJob);
}

async function runJob() {
  const result = await sendDueArticleNotifications();
  const staleSubscribersDeleted = await deleteStaleSubscribers();
  return NextResponse.json({ ok: true, ...result, staleSubscribersDeleted });
}
