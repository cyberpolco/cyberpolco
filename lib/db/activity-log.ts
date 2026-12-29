import crypto from "crypto";
import { and, desc, eq, lt, sql } from "drizzle-orm";
import { db } from "./client";
import { activityLog } from "./schema";
import type { ActivityAction } from "@/lib/activity/actions";
import { searchWords } from "@/lib/utils/search";

export type ActivityEntry = typeof activityLog.$inferSelect;

export const ACTIVITY_PAGE_SIZE = 50;
const RETENTION_MONTHS = 12;
// The database's version of what lib/utils/search.ts does: letter for letter.
const ACCENTED = "àáâãäçèéêëìíîïñòóôõöùúûüýÿÀÁÂÃÄÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜÝ";
const PLAIN = "aaaaaceeeeiiiinooooouuuuyyAAAAACEEEEIIIINOOOOOUUUUY";

export async function addActivity(
  entry: Omit<ActivityEntry, "id" | "at" | "action"> & { action: ActivityAction }
): Promise<void> {
  await db.insert(activityLog).values({ ...entry, id: crypto.randomUUID(), at: new Date().toISOString() });
}

/** Newest first. `page` starts at 1. */
export async function getActivity(filter: {
  action?: ActivityAction;
  search?: string;
  page: number;
}): Promise<{ entries: ActivityEntry[]; hasMore: boolean }> {
  const text = sql`lower(translate(concat_ws(' ', ${activityLog.actorEmail}, ${activityLog.target}, ${activityLog.details}, ${activityLog.ip}), ${ACCENTED}, ${PLAIN}))`;
  const words = searchWords(filter.search ?? "").map((word) => `%${word.replace(/[\\%_]/g, "\\$&")}%`);
  const rows = await db
    .select()
    .from(activityLog)
    .where(
      and(
        filter.action ? eq(activityLog.action, filter.action) : undefined,
        ...words.map((word) => sql`${text} like ${word}`)
      )
    )
    .orderBy(desc(activityLog.at), desc(activityLog.id))
    .limit(ACTIVITY_PAGE_SIZE + 1)
    .offset((filter.page - 1) * ACTIVITY_PAGE_SIZE);
  return { entries: rows.slice(0, ACTIVITY_PAGE_SIZE), hasMore: rows.length > ACTIVITY_PAGE_SIZE };
}

export function activityCutoff(now: Date): string {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - RETENTION_MONTHS);
  // A day's margin over the database's own 365-day rule, so a small clock
  // difference between the two can't make the whole cleanup fail.
  cutoff.setUTCDate(cutoff.getUTCDate() - 1);
  return cutoff.toISOString();
}

/** The database itself refuses to delete anything newer than 365 days. */
export async function deleteOldActivity(now: Date): Promise<number> {
  const deleted = await db
    .delete(activityLog)
    .where(lt(activityLog.at, activityCutoff(now)))
    .returning({ id: activityLog.id });
  return deleted.length;
}
