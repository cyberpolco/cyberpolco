import { list } from "@vercel/blob";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  academyCourses,
  academyEnrollments,
  applications,
  pendingChanges,
  receipts,
  starlinkInvoices,
} from "@/lib/db/schema";
import { folderOf } from "./folders";
import { privatePathname, privateToken, publicOriginalPathname, putPrivateFile } from "./private-store";

// Also as a page would encode it (next/image), with %2F for /.
const LINK_TO_ORIGINAL =
  /\.public\.blob\.vercel-storage\.com(?:\/|%2F)(?:cvs|receipts|invoices|certificates|lesson-materials)(?:\/|%2F)/gi;

/**
 * Copies files that were uploaded before the private store existed, and
 * points their records at the copies. The public originals are left alone.
 * Safe to run again: only records still pointing at an original are touched,
 * and one that someone edits meanwhile is left for the next run.
 *
 * Temporary: remove once the originals have been deleted.
 */
export async function moveFilesToPrivateStore(): Promise<{ moved: number; unused: Record<string, number | string[]> }> {
  const newUrls = new Map<string, string>();
  const used = new Set<string>();
  let moved = 0;

  async function newUrlFor(url: string): Promise<string | undefined> {
    const pathname = publicOriginalPathname(url);
    if (!pathname) {
      const alreadyPrivate = privatePathname(url);
      if (alreadyPrivate) used.add(alreadyPrivate);
      return undefined;
    }
    used.add(pathname);
    const known = newUrls.get(url);
    if (known) return known;

    const res = await fetch(url);
    if (!res.ok) {
      console.error(`Private files: an original in ${folderOf(pathname)} couldn't be read (${res.status}).`);
      return undefined;
    }
    const copy = await putPrivateFile(pathname, Buffer.from(await res.arrayBuffer()), {
      contentType: res.headers.get("content-type") ?? "application/octet-stream",
      allowOverwrite: true,
    });
    newUrls.set(url, copy);
    return copy;
  }

  /** The same data with every original's address replaced, or undefined if there are none. */
  async function withNewUrls<T>(data: T): Promise<T | undefined> {
    let json = JSON.stringify(data);
    let changed = false;
    for (const url of new Set(json.match(/https:\/\/[^"\\\s]+\.blob\.vercel-storage\.com\/[^"\\\s]+/g) ?? [])) {
      const copy = await newUrlFor(url);
      if (!copy) continue;
      json = json.replaceAll(`"${url}"`, `"${copy}"`);
      changed = true;
    }
    return changed ? (JSON.parse(json) as T) : undefined;
  }

  for (const { id, cvUrl } of await db.select().from(applications)) {
    const copy = await newUrlFor(cvUrl);
    if (!copy) continue;
    await db.update(applications).set({ cvUrl: copy }).where(and(eq(applications.id, id), eq(applications.cvUrl, cvUrl)));
    moved++;
  }
  for (const { id, fileUrl } of await db.select().from(receipts)) {
    const copy = await newUrlFor(fileUrl);
    if (!copy) continue;
    await db.update(receipts).set({ fileUrl: copy }).where(and(eq(receipts.id, id), eq(receipts.fileUrl, fileUrl)));
    moved++;
  }
  for (const { id, fileUrl } of await db.select().from(starlinkInvoices)) {
    const copy = fileUrl && (await newUrlFor(fileUrl));
    if (!copy) continue;
    await db
      .update(starlinkInvoices)
      .set({ fileUrl: copy })
      .where(and(eq(starlinkInvoices.id, id), eq(starlinkInvoices.fileUrl, fileUrl)));
    moved++;
  }
  for (const { id, certificateFileUrl } of await db.select().from(academyEnrollments)) {
    const copy = certificateFileUrl && (await newUrlFor(certificateFileUrl));
    if (!copy) continue;
    await db
      .update(academyEnrollments)
      .set({ certificateFileUrl: copy })
      .where(and(eq(academyEnrollments.id, id), eq(academyEnrollments.certificateFileUrl, certificateFileUrl)));
    moved++;
  }
  for (const { id, modules } of await db.select().from(academyCourses)) {
    const updated = await withNewUrls(modules);
    if (!updated) continue;
    await db
      .update(academyCourses)
      .set({ modules: updated })
      .where(and(eq(academyCourses.id, id), eq(academyCourses.modules, modules)));
    moved++;
  }
  // Proposed edits, or approving one later would bring the old addresses back.
  const changes = await db
    .select()
    .from(pendingChanges)
    .where(inArray(pendingChanges.targetTable, ["academy_course", "academy_enrollment"]));
  for (const { id, proposedData } of changes) {
    const updated = await withNewUrls(proposedData);
    if (!updated) continue;
    await db.update(pendingChanges).set({ proposedData: updated }).where(eq(pendingChanges.id, id));
    moved++;
  }

  // Files in the private store no record mentions. Receipt names are
  // payment IDs, safe to log; others are counted only.
  const unused: Record<string, number | string[]> = {};
  let cursor: string | undefined;
  do {
    const page = await list({ cursor, token: privateToken() });
    for (const blob of page.blobs) {
      if (used.has(blob.pathname)) continue;
      const folder = folderOf(blob.pathname) ?? "other";
      if (folder === "receipts") unused.receipts = [...((unused.receipts as string[]) ?? []), blob.pathname];
      else unused[folder] = ((unused[folder] as number) ?? 0) + 1;
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return { moved, unused };
}

/**
 * Read only. Searches every text column of every table for a link to a
 * private kind of file in the public store: before the originals are
 * deleted, nothing should still point at one. Returns counts per column.
 */
export async function findLinksToOriginals(): Promise<Record<string, number>> {
  const columns = (
    await db.execute(sql`
      select c.table_name as t, c.column_name as c
      from information_schema.columns c
      join information_schema.tables t using (table_schema, table_name)
      where c.table_schema = 'public' and t.table_type = 'BASE TABLE'
        and c.data_type in ('text', 'character varying', 'jsonb', 'json', 'ARRAY')`)
  ).rows as { t: string; c: string }[];

  const found: Record<string, number> = { columnsSearched: columns.length };
  for (const { t, c } of columns) {
    const column = sql.raw(`"${t.replaceAll('"', '""')}"."${c.replaceAll('"', '""')}"`);
    const rows = (
      await db.execute(
        sql`select ${column}::text as v from ${sql.raw(`"${t.replaceAll('"', '""')}"`)}
            where ${column}::text ilike '%.public.blob.vercel-storage.com%'`
      )
    ).rows as { v: string }[];
    const n = rows.reduce((sum, { v }) => sum + (v.match(LINK_TO_ORIGINAL) ?? []).length, 0);
    if (n) found[`${t}.${c}`] = n;
  }
  return found;
}
