import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/auth/cron";
import { sendProblemDigest } from "@/lib/problems/digest";

// Asks pawaPay about each newly stuck payment, one at a time.
export const maxDuration = 120;

/**
 * Daily (see vercel.json), after the other jobs so it includes their
 * failures: looks for payments stuck on pending and emails info@ about
 * anything not reported yet. Sends nothing when there's nothing to say.
 */
export async function GET(req: NextRequest) {
  if (!isAuthorizedCronRequest(req.headers)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ ok: true, ...(await sendProblemDigest(new Date())) });
}
