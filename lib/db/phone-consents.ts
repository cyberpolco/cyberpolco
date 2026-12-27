import { count, eq, or, sql } from "drizzle-orm";
import { db } from "./client";
import { phoneConsents, phoneMessages } from "./schema";

export type PhoneConsent = typeof phoneConsents.$inferSelect;

export async function getPhoneConsents(): Promise<PhoneConsent[]> {
  return db.select().from(phoneConsents);
}

export async function getPhoneConsent(phone: string): Promise<PhoneConsent | undefined> {
  const [row] = await db.select().from(phoneConsents).where(eq(phoneConsents.phone, phone));
  return row;
}

/** The person's own answer, from their portal: always replaces the last one. */
export async function setPhoneConsent(consent: Omit<PhoneConsent, "updatedAt">): Promise<void> {
  const row = { ...consent, updatedAt: new Date().toISOString() };
  await db.insert(phoneConsents).values(row).onConflictDoUpdate({ target: phoneConsents.phone, set: row });
}

/** The box ticked when registering. Never undoes an earlier "no" or STOP. */
export async function grantPhoneConsentFromRegistration(phone: string, locale: "fr" | "en"): Promise<void> {
  const row = { phone, locale, status: "on", source: "registration", updatedAt: new Date().toISOString() } as const;
  await db
    .insert(phoneConsents)
    .values(row)
    .onConflictDoUpdate({ target: phoneConsents.phone, set: row, setWhere: eq(phoneConsents.status, "invited") });
}

/**
 * Someone replied STOP, or opted out of our SMS. Returns their language, or undefined when we never
 * wrote to that number: then it's an ordinary chat that happens to say "stop".
 */
export async function stopPhone(phone: string): Promise<"fr" | "en" | undefined> {
  const consent = await getPhoneConsent(phone);
  if (consent?.status === "off") return undefined;
  if (!consent) {
    const [sent] = await db
      .select({ id: phoneMessages.id })
      .from(phoneMessages)
      .where(or(eq(phoneMessages.phone, phone), eq(phoneMessages.smsPhone, phone)))
      .limit(1);
    if (!sent) return undefined;
  }
  const locale = consent?.locale ?? "fr";
  await setPhoneConsent({ phone, status: "off", locale, source: "reply" });
  return locale;
}

export async function countPhoneConsents(): Promise<Record<PhoneConsent["status"], number>> {
  const rows = await db
    .select({ status: phoneConsents.status, n: count() })
    .from(phoneConsents)
    .groupBy(phoneConsents.status);
  const counts = { on: 0, off: 0, invited: 0 };
  for (const r of rows) counts[r.status] = r.n;
  return counts;
}

/** Records the invitation; false if this number was already asked or answered. */
export async function claimPhoneInvitation(phone: string, locale: "fr" | "en"): Promise<boolean> {
  const rows = await db
    .insert(phoneConsents)
    .values({ phone, locale, status: "invited", source: "invitation", updatedAt: new Date().toISOString() })
    .onConflictDoNothing()
    .returning({ phone: phoneConsents.phone });
  return rows.length > 0;
}

/** Lets a number be invited again after its email couldn't be sent. */
export async function releasePhoneInvitation(phone: string): Promise<void> {
  await db.delete(phoneConsents).where(sql`${phoneConsents.phone} = ${phone} and ${phoneConsents.status} = 'invited'`);
}

export async function getAskedPhones(): Promise<Set<string>> {
  const rows = await db.select({ phone: phoneConsents.phone }).from(phoneConsents);
  return new Set(rows.map((r) => r.phone));
}
