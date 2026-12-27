import crypto from "crypto";
import { and, desc, eq, isNull, lt, ne } from "drizzle-orm";
import { db } from "./client";
import { phoneMessages } from "./schema";

export type PhoneMessage = typeof phoneMessages.$inferSelect;

const BODY_RETENTION_DAYS = 90;

/** Saves the message as queued; undefined if this event was already handled. */
export async function createPhoneMessage(
  input: Pick<PhoneMessage, "dedupeKey" | "phone" | "smsPhone" | "template" | "body" | "urgent">
): Promise<PhoneMessage | undefined> {
  const now = new Date().toISOString();
  const [row] = await db
    .insert(phoneMessages)
    .values({ ...input, id: crypto.randomUUID(), status: "queued", channel: "whatsapp", createdAt: now, updatedAt: now })
    .onConflictDoNothing()
    .returning();
  return row;
}

/**
 * Records how WhatsApp went. Returns the message only to the one caller that
 * settled it, so a repeated report can't send a second SMS.
 */
export async function settlePhoneMessage(
  id: string,
  result: { status: "sent" } | { status: "failed"; reason: string }
): Promise<PhoneMessage | undefined> {
  const [row] = await db
    .update(phoneMessages)
    .set({ status: result.status, reason: result.status === "failed" ? result.reason : null, updatedAt: new Date().toISOString() })
    .where(and(eq(phoneMessages.id, id), eq(phoneMessages.status, "queued")))
    .returning();
  return row;
}

export async function markSentBySms(id: string, smsId: string | null): Promise<void> {
  await db
    .update(phoneMessages)
    .set({ status: "sent", channel: "sms", smsId, updatedAt: new Date().toISOString() })
    .where(eq(phoneMessages.id, id));
}

export async function markSmsDelivered(smsId: string): Promise<void> {
  await db
    .update(phoneMessages)
    .set({ smsStatus: "delivered", updatedAt: new Date().toISOString() })
    .where(eq(phoneMessages.smsId, smsId));
}

/** Returns the message's id the first time only; undefined for an SMS we don't know. */
export async function markSmsFailed(smsId: string): Promise<string | undefined> {
  const [row] = await db
    .update(phoneMessages)
    .set({ smsStatus: "failed", updatedAt: new Date().toISOString() })
    .where(and(eq(phoneMessages.smsId, smsId), isNull(phoneMessages.smsStatus)))
    .returning({ id: phoneMessages.id });
  return row?.id;
}

export async function getUnreportedPhoneMessages(before: Date): Promise<PhoneMessage[]> {
  return db
    .select()
    .from(phoneMessages)
    .where(and(eq(phoneMessages.status, "queued"), lt(phoneMessages.createdAt, before.toISOString())));
}

export async function getRecentPhoneMessages(limit = 50): Promise<PhoneMessage[]> {
  return db.select().from(phoneMessages).orderBy(desc(phoneMessages.createdAt)).limit(limit);
}

export async function clearOldPhoneMessageBodies(now: Date): Promise<number> {
  const cutoff = new Date(now.getTime() - BODY_RETENTION_DAYS * 86_400_000).toISOString();
  const rows = await db
    .update(phoneMessages)
    .set({ body: "" })
    .where(and(lt(phoneMessages.createdAt, cutoff), ne(phoneMessages.body, "")))
    .returning({ id: phoneMessages.id });
  return rows.length;
}
