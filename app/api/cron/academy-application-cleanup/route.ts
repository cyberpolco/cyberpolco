import { NextRequest, NextResponse } from "next/server";
import { deleteAbandonedApplications } from "@/lib/db/academy-applications";

/**
 * Triggered daily by Vercel Cron (see vercel.json), authorized with the
 * shared secret. Deletes unpaid/rejected Academy applications after 6
 * months, as the privacy policy says. Safe to run twice.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  // Refuse when the secret isn't configured, rather than accept "Bearer undefined".
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const deleted = await deleteAbandonedApplications(new Date());
  console.log(`Academy application cleanup: deleted ${deleted}.`);
  return NextResponse.json({ ok: true, deleted });
}
