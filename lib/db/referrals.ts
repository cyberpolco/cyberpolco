import crypto from "crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "./client";
import { REFERRAL_PAY_PERCENT } from "@/lib/academy/pricing";
import { academyReferralCodes, academyReferrals, pawapayTransactions } from "./schema";

// Refer-a-friend storage. The rules (agreed 2026-12-05):
// - a referral counts once the friend's account is created (payment or
//   super-admin approval), never on a bare form submission;
// - the referrer holds at most one unused discount at a time;
// - the discount applies only to a mobile money course payment, and is used
//   up only when that payment completes.

// No 0/O/1/I/L — read aloud and typed by hand from a WhatsApp message.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;

export function newShareCode(): string {
  return Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)]).join("");
}

/** The learner's referral code, created on first use. */
export async function getOrCreateReferralCode(studentId: string): Promise<string> {
  const [existing] = await db.select().from(academyReferralCodes).where(eq(academyReferralCodes.studentId, studentId));
  if (existing) return existing.code;

  // A code collision (31^8 space) is vanishingly rare; retry a few times.
  for (let attempt = 0; attempt < 5; attempt++) {
    const [row] = await db
      .insert(academyReferralCodes)
      .values({ studentId, code: newShareCode(), createdAt: new Date().toISOString() })
      .onConflictDoNothing()
      .returning();
    if (row) return row.code;
    // Either the code collided or a concurrent request created this
    // learner's row first — in the latter case, use theirs.
    const [raced] = await db.select().from(academyReferralCodes).where(eq(academyReferralCodes.studentId, studentId));
    if (raced) return raced.code;
  }
  throw new Error(`Could not allocate a referral code for ${studentId}.`);
}

export async function getReferrerByCode(code: string): Promise<string | undefined> {
  if (!code) return undefined;
  const [row] = await db
    .select({ studentId: academyReferralCodes.studentId })
    .from(academyReferralCodes)
    .where(eq(academyReferralCodes.code, code.trim().toUpperCase()));
  return row?.studentId;
}

export async function isKnownReferralCode(code: string): Promise<boolean> {
  return (await getReferrerByCode(code)) !== undefined;
}

// Payment statuses that release a reserved discount (the deposit is over and
// didn't take the money).
const RELEASED_STATUSES = ["FAILED", "REJECTED"];

type ReferralRow = typeof academyReferrals.$inferSelect;

/**
 * Whether an earned, unredeemed reward can be used by a new payment: it isn't
 * held by any payment, or the payment holding it failed (FAILED/REJECTED) —
 * a failed payment never uses the discount up. One still in progress keeps
 * it held; a COMPLETED one redeems it (redeemReferralRewardForDeposit).
 */
export function isRewardAvailable(r: { reservedPawapayId: string | null; reservedStatus: string | null }): boolean {
  return !r.reservedPawapayId || (r.reservedStatus !== null && RELEASED_STATUSES.includes(r.reservedStatus));
}

async function unusedRewards(studentId: string): Promise<(ReferralRow & { reservedStatus: string | null })[]> {
  const rows = await db
    .select({ referral: academyReferrals, reservedStatus: pawapayTransactions.status })
    .from(academyReferrals)
    .leftJoin(pawapayTransactions, eq(pawapayTransactions.pawapayId, academyReferrals.reservedPawapayId))
    .where(
      and(
        eq(academyReferrals.referrerStudentId, studentId),
        eq(academyReferrals.rewardGranted, true),
        isNull(academyReferrals.redeemedAt)
      )
    );
  return rows.map((r) => ({ ...r.referral, reservedStatus: r.reservedStatus }));
}

/**
 * The learner's discount that a new payment may use right now: earned, not
 * redeemed, and not held by a payment that's still in flight.
 */
export async function getAvailableReferralReward(studentId: string): Promise<ReferralRow | undefined> {
  return (await unusedRewards(studentId)).find(isRewardAvailable);
}

/** Holds the discount for this deposit; it's redeemed when the deposit completes. */
export async function reserveReferralReward(referralId: string, pawapayId: string): Promise<void> {
  await db.update(academyReferrals).set({ reservedPawapayId: pawapayId }).where(eq(academyReferrals.id, referralId));
}

/** Called when a course deposit completes. No-op unless it had reserved a discount. */
export async function redeemReferralRewardForDeposit(pawapayId: string, enrollmentId: string): Promise<void> {
  await db
    .update(academyReferrals)
    .set({ redeemedAt: new Date().toISOString(), redeemedEnrollmentId: enrollmentId })
    .where(and(eq(academyReferrals.reservedPawapayId, pawapayId), isNull(academyReferrals.redeemedAt)));
}

/**
 * Records that `referredStudentId` joined through `code`, on activation of
 * their application. Idempotent per application. Grants a discount only if
 * the referrer doesn't already hold an unused one.
 */
export async function creditReferral(params: {
  code: string;
  referredApplicationId: string;
  referredStudentId: string;
}): Promise<void> {
  const referrerStudentId = await getReferrerByCode(params.code);
  if (!referrerStudentId || referrerStudentId === params.referredStudentId) return;

  const rewardGranted = (await unusedRewards(referrerStudentId)).length === 0;
  await db
    .insert(academyReferrals)
    .values({
      id: crypto.randomUUID(),
      referrerStudentId,
      referredApplicationId: params.referredApplicationId,
      referredStudentId: params.referredStudentId,
      rewardGranted,
      payPercent: REFERRAL_PAY_PERCENT,
      createdAt: new Date().toISOString(),
    })
    .onConflictDoNothing();
}

export type ReferralSummary = {
  code: string;
  friendsJoined: number;
  // What the ready discount makes them pay, in % of the price; null = none ready.
  readyPayPercent: number | null;
  rewardInUse: boolean;
};

export async function getReferralSummary(studentId: string): Promise<ReferralSummary> {
  const [code, [{ count }], unused] = await Promise.all([
    getOrCreateReferralCode(studentId),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(academyReferrals)
      .where(eq(academyReferrals.referrerStudentId, studentId)),
    unusedRewards(studentId),
  ]);
  const available = unused.find(isRewardAvailable);
  return { code, friendsJoined: count, readyPayPercent: available?.payPercent ?? null, rewardInUse: unused.length > 0 && !available };
}

export type ReferralStatus = "available" | "in_use" | "redeemed" | "not_granted";

export type ReferralForAdmin = ReferralRow & { status: ReferralStatus };

/** Every referral, newest first, with what happened to its discount — for the admin Applications page. */
export async function getReferralsForAdmin(): Promise<ReferralForAdmin[]> {
  const rows = await db
    .select({ referral: academyReferrals, reservedStatus: pawapayTransactions.status })
    .from(academyReferrals)
    .leftJoin(pawapayTransactions, eq(pawapayTransactions.pawapayId, academyReferrals.reservedPawapayId))
    .orderBy(sql`${academyReferrals.createdAt} desc`);
  return rows.map(({ referral, reservedStatus }) => ({
    ...referral,
    status: !referral.rewardGranted
      ? "not_granted"
      : referral.redeemedAt
        ? "redeemed"
        : isRewardAvailable({ reservedPawapayId: referral.reservedPawapayId, reservedStatus })
          ? "available"
          : "in_use",
  }));
}

/** Referral code → referrer's Student ID, for labelling applications. */
export async function getReferralCodeOwners(): Promise<Map<string, string>> {
  const rows = await db.select().from(academyReferralCodes);
  return new Map(rows.map((r) => [r.code, r.studentId]));
}
