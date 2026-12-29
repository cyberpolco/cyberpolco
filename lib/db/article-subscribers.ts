import { and, desc, eq, isNull, lt, lte, or } from "drizzle-orm";
import { db } from "./client";
import { articleSubscribers as subscribersTable, articles as articlesTable } from "./schema";
import { siteDay } from "@/lib/utils/date-format";

export type ArticleSubscriber = typeof subscribersTable.$inferSelect;
export type SubscriberLocale = ArticleSubscriber["locale"];

function newToken(): string {
  return crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
}

export function normalizeSubscriberEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function getArticleSubscribers(): Promise<ArticleSubscriber[]> {
  return db.select().from(subscribersTable).orderBy(desc(subscribersTable.createdAt));
}

export async function getConfirmedSubscribers(): Promise<ArticleSubscriber[]> {
  return db.select().from(subscribersTable).where(eq(subscribersTable.status, "confirmed"));
}

export async function getSubscriberByToken(token: string): Promise<ArticleSubscriber | undefined> {
  if (!token) return undefined;
  const [row] = await db.select().from(subscribersTable).where(eq(subscribersTable.token, token));
  return row;
}

/**
 * Records a sign-up. Returns the subscriber when a confirmation email should
 * go out (new, still pending, or coming back after unsubscribing) and null
 * when they're already confirmed — the caller answers the visitor the same
 * way either way, so nobody can probe which addresses are on the list.
 */
export async function upsertPendingSubscriber(
  email: string,
  locale: SubscriberLocale
): Promise<ArticleSubscriber | null> {
  const normalized = normalizeSubscriberEmail(email);
  const [existing] = await db.select().from(subscribersTable).where(eq(subscribersTable.email, normalized));
  if (existing?.status === "confirmed") return null;

  if (existing) {
    const [row] = await db
      .update(subscribersTable)
      .set({ status: "pending", locale, unsubscribedAt: null })
      .where(eq(subscribersTable.id, existing.id))
      .returning();
    return row;
  }

  const [row] = await db
    .insert(subscribersTable)
    .values({
      id: crypto.randomUUID(),
      email: normalized,
      locale,
      status: "pending",
      token: newToken(),
      createdAt: new Date().toISOString(),
    })
    // Two sign-ups racing for the same address: the second one is a no-op.
    .onConflictDoNothing({ target: subscribersTable.email })
    .returning();
  return row ?? null;
}

export async function confirmSubscriber(token: string): Promise<ArticleSubscriber | undefined> {
  const subscriber = await getSubscriberByToken(token);
  if (!subscriber) return undefined;
  if (subscriber.status === "confirmed") return subscriber;
  const [row] = await db
    .update(subscribersTable)
    .set({ status: "confirmed", confirmedAt: new Date().toISOString(), unsubscribedAt: null })
    .where(eq(subscribersTable.id, subscriber.id))
    .returning();
  return row;
}

export async function unsubscribeByToken(token: string): Promise<boolean> {
  const subscriber = await getSubscriberByToken(token);
  if (!subscriber) return false;
  if (subscriber.status !== "unsubscribed") {
    await db
      .update(subscribersTable)
      .set({ status: "unsubscribed", unsubscribedAt: new Date().toISOString() })
      .where(eq(subscribersTable.id, subscriber.id));
  }
  return true;
}

// Unconfirmed sign-ups and unsubscribed addresses are only kept this long —
// see the privacy policy (lib/content/legal.ts).
export const STALE_SUBSCRIBER_RETENTION_DAYS = 30;

export async function deleteStaleSubscribers(now: Date = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - STALE_SUBSCRIBER_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const rows = await db
    .delete(subscribersTable)
    .where(
      or(
        and(eq(subscribersTable.status, "pending"), lt(subscribersTable.createdAt, cutoff)),
        and(eq(subscribersTable.status, "unsubscribed"), lt(subscribersTable.unsubscribedAt, cutoff))
      )
    )
    .returning({ id: subscribersTable.id });
  return rows.length;
}

export async function deleteSubscriber(id: string): Promise<void> {
  await db.delete(subscribersTable).where(eq(subscribersTable.id, id));
}

// ---- Article side: "send to subscribers" requests ----

export async function requestArticleNotification(slug: string): Promise<void> {
  await db
    .update(articlesTable)
    .set({ notifySubscribers: true })
    .where(and(eq(articlesTable.slug, slug), isNull(articlesTable.notifiedAt)));
}

export async function cancelArticleNotification(slug: string): Promise<void> {
  await db
    .update(articlesTable)
    .set({ notifySubscribers: false })
    .where(and(eq(articlesTable.slug, slug), isNull(articlesTable.notifiedAt)));
}

/**
 * Claims every requested, not-yet-sent article whose publish date has
 * arrived. The UPDATE ... WHERE notified_at IS NULL is the lock: the save
 * action and the daily cron can't both send the same article.
 */
export async function claimDueArticleNotifications(
  today: string = siteDay()
): Promise<{ slug: string }[]> {
  return db
    .update(articlesTable)
    .set({ notifiedAt: new Date().toISOString() })
    .where(
      and(
        eq(articlesTable.notifySubscribers, true),
        isNull(articlesTable.notifiedAt),
        lte(articlesTable.date, today)
      )
    )
    .returning({ slug: articlesTable.slug });
}

export async function setArticleNotifiedCount(slug: string, count: number): Promise<void> {
  await db.update(articlesTable).set({ notifiedCount: count }).where(eq(articlesTable.slug, slug));
}

/**
 * Articles are keyed by slug and a rename inserts a fresh row, so the
 * "already sent" state has to be copied over or the renamed article could
 * be emailed a second time.
 */
export async function carryOverArticleNotification(fromSlug: string, toSlug: string): Promise<void> {
  const [from] = await db
    .select({
      notifySubscribers: articlesTable.notifySubscribers,
      notifiedAt: articlesTable.notifiedAt,
      notifiedCount: articlesTable.notifiedCount,
    })
    .from(articlesTable)
    .where(eq(articlesTable.slug, fromSlug));
  if (!from) return;
  await db.update(articlesTable).set(from).where(eq(articlesTable.slug, toSlug));
}
