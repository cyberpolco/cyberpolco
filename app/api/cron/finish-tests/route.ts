import { NextRequest, NextResponse } from "next/server";
import { handInExpired } from "@/lib/academy/hand-in";
import { isAuthorizedCronRequest } from "@/lib/auth/cron";
import { reportIfJobFails } from "@/lib/problems/cron";

/**
 * Daily (see vercel.json): hands in the saved answers of tests whose time ran
 * out while the student was away. Opening the student's or the grading page
 * does it sooner. Safe to run twice.
 */
export async function GET(req: NextRequest) {
  if (!isAuthorizedCronRequest(req.headers)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return reportIfJobFails("unfinished tests", async () => NextResponse.json({ ok: true, handedIn: await handInExpired() }));
}
