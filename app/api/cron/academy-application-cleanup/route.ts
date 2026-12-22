import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/auth/cron";
import { deleteAbandonedApplications } from "@/lib/db/academy-applications";
import { deleteOldActivity } from "@/lib/db/activity-log";
import { deleteAbandonedDonations } from "@/lib/db/donations";
import { encryptStoredPasswords } from "@/lib/db/starlink-passwords";
import { reportIfJobFails } from "@/lib/problems/cron";

/**
 * Triggered daily by Vercel Cron (see vercel.json), authorized with the
 * shared secret. Deletes unpaid/rejected Academy applications after 6
 * months, and unpaid/failed donations after 30 days, as the privacy policy
 * says. Also deletes activity log entries after 12 months, and encrypts
 * any Starlink password still stored in plain text. Safe to run twice.
 */
export async function GET(req: NextRequest) {
  if (!isAuthorizedCronRequest(req.headers)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return reportIfJobFails("data cleanup", runJob);
}

async function runJob() {
  const now = new Date();
  const deleted = await deleteAbandonedApplications(now);
  const deletedDonations = await deleteAbandonedDonations(now);
  const deletedActivity = await deleteOldActivity(now);
  // Last, so a problem with the key can't stop the deletions.
  const encryptedRecords = await encryptStoredPasswords();
  console.log(
    `Cleanup: deleted ${deleted} academy applications, ${deletedDonations} unpaid donations, ${deletedActivity} activity log entries; encrypted ${encryptedRecords} Starlink records.`
  );
  return NextResponse.json({ ok: true, deleted, deletedDonations, deletedActivity, encryptedRecords });
}
