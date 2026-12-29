import { and, desc, eq, isNull, lt, ne, notExists, notInArray } from "drizzle-orm";
import { db } from "./client";
import { donations as donationsTable, pawapayTransactions } from "./schema";
import { siteDay } from "@/lib/utils/date-format";

export type Donation = typeof donationsTable.$inferSelect;
export type DonationStatus = Donation["status"];

// Unpaid donations (never completed) are only kept this long — see the
// privacy policy and app/api/cron/academy-application-cleanup.
export const UNPAID_DONATION_RETENTION_DAYS = 30;

export async function createDonation(donation: Donation): Promise<void> {
  await db.insert(donationsTable).values(donation);
}

export async function getDonationById(id: string): Promise<Donation | undefined> {
  const [row] = await db.select().from(donationsTable).where(eq(donationsTable.id, id));
  return row;
}

export async function getDonationByToken(token: string): Promise<Donation | undefined> {
  const [row] = await db.select().from(donationsTable).where(eq(donationsTable.token, token));
  return row;
}

export async function getDonations(): Promise<Donation[]> {
  return db.select().from(donationsTable).orderBy(desc(donationsTable.createdAt));
}

export async function setDonationStatus(id: string, status: DonationStatus): Promise<void> {
  const now = new Date().toISOString();
  await db
    .update(donationsTable)
    .set({ status, updatedAt: now, ...(status === "completed" ? { completedAt: now } : {}) })
    .where(eq(donationsTable.id, id));
}

// Marks a donation paid. Returns true only for the call that actually flipped
// it, so the webhook and the status poll can't both run the follow-up.
export async function markDonationCompleted(id: string): Promise<boolean> {
  const now = new Date().toISOString();
  const rows = await db
    .update(donationsTable)
    .set({ status: "completed", completedAt: now, updatedAt: now })
    .where(and(eq(donationsTable.id, id), ne(donationsTable.status, "completed")))
    .returning({ id: donationsTable.id });
  return rows.length > 0;
}

// Claims the right to send the thank-you; true for exactly one caller.
export async function claimDonationThankYou(id: string): Promise<boolean> {
  const rows = await db
    .update(donationsTable)
    .set({ thankedAt: new Date().toISOString() })
    .where(and(eq(donationsTable.id, id), isNull(donationsTable.thankedAt)))
    .returning({ id: donationsTable.id });
  return rows.length > 0;
}

export async function setDonationHiddenByStaff(id: string, hidden: boolean): Promise<void> {
  await db
    .update(donationsTable)
    .set({ hiddenByStaff: hidden, updatedAt: new Date().toISOString() })
    .where(eq(donationsTable.id, id));
}

export type WallEntry = { id: string; name: string; completedAt: string };

// "Ada M." — first name plus last initial. Never the amount or message.
export function wallName(firstName: string, lastName: string): string {
  const initial = lastName.trim().charAt(0).toUpperCase();
  return initial ? `${firstName.trim()} ${initial}.` : firstName.trim();
}

export async function getSupportersWall(limit = 24): Promise<WallEntry[]> {
  const rows = await db
    .select()
    .from(donationsTable)
    .where(
      and(
        eq(donationsTable.status, "completed"),
        eq(donationsTable.showOnWall, true),
        eq(donationsTable.hiddenByStaff, false)
      )
    )
    .orderBy(desc(donationsTable.completedAt))
    .limit(limit);
  return rows.map((r) => ({ id: r.id, name: wallName(r.firstName, r.lastName), completedAt: r.completedAt ?? r.createdAt }));
}

// Never deletes a donation with a payment that may still complete (or did):
// only ones with no deposit, or whose deposits all failed.
export function deleteAbandonedDonationsQuery(now: Date) {
  const cutoff = new Date(now.getTime() - UNPAID_DONATION_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  return db
    .delete(donationsTable)
    .where(
      and(
        ne(donationsTable.status, "completed"),
        lt(donationsTable.updatedAt, cutoff),
        notExists(
          db
            .select({ id: pawapayTransactions.id })
            .from(pawapayTransactions)
            .where(
              and(
                eq(pawapayTransactions.referenceType, "donation"),
                eq(pawapayTransactions.referenceId, donationsTable.id),
                notInArray(pawapayTransactions.status, ["FAILED", "REJECTED"])
              )
            )
        )
      )
    )
    .returning({ id: donationsTable.id });
}

export async function deleteAbandonedDonations(now: Date): Promise<number> {
  return (await deleteAbandonedDonationsQuery(now)).length;
}

export type DonationStats = { totalCents: number; count: number; donors: number; thisMonthCents: number };

export function computeDonationStats(rows: Donation[], now = new Date()): DonationStats {
  const completed = rows.filter((d) => d.status === "completed");
  const monthKey = siteDay(now).slice(0, 7);
  return {
    totalCents: completed.reduce((sum, d) => sum + d.amountCents, 0),
    count: completed.length,
    donors: new Set(completed.map((d) => d.email.toLowerCase())).size,
    thisMonthCents: completed
      .filter((d) => d.completedAt && siteDay(d.completedAt).slice(0, 7) === monthKey)
      .reduce((sum, d) => sum + d.amountCents, 0),
  };
}
