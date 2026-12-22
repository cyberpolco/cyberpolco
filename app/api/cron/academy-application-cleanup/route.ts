import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/auth/cron";
import { deleteAbandonedApplications } from "@/lib/db/academy-applications";
import { deleteOldActivity } from "@/lib/db/activity-log";
import { deleteAbandonedDonations } from "@/lib/db/donations";
import { findLinksToOriginals, moveFilesToPrivateStore } from "@/lib/files/move-to-private";
import { encryptStoredPasswords } from "@/lib/db/starlink-passwords";

// Copying files can take a while the first time.
export const maxDuration = 300;

/**
 * Triggered daily by Vercel Cron (see vercel.json), authorized with the
 * shared secret. Deletes unpaid/rejected Academy applications after 6
 * months, and unpaid/failed donations after 30 days, as the privacy policy
 * says. Also deletes activity log entries after 12 months, and encrypts
 * any Starlink password still stored in plain text, and copies private files out of the
 * public store. Safe to run twice.
 */
export async function GET(req: NextRequest) {
  if (!isAuthorizedCronRequest(req.headers)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const deleted = await deleteAbandonedApplications(now);
  const deletedDonations = await deleteAbandonedDonations(now);
  const deletedActivity = await deleteOldActivity(now);
  // Last, so a problem with the key can't stop the deletions.
  const encryptedRecords = await encryptStoredPasswords();
  const files = await moveFilesToPrivateStore();
  const linksToOriginals = await findLinksToOriginals();
  console.log(
    `Cleanup: deleted ${deleted} academy applications, ${deletedDonations} unpaid donations, ${deletedActivity} activity log entries; encrypted ${encryptedRecords} Starlink records; moved files for ${files.moved} records, unused originals: ${JSON.stringify(files.unused)}; links to originals: ${JSON.stringify(linksToOriginals)}.`
  );
  return NextResponse.json({ ok: true, deleted, deletedDonations, deletedActivity, encryptedRecords, files });
}
