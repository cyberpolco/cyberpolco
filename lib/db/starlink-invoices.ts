import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "./client";
import { starlinkInvoices as table } from "./schema";

export type StarlinkInvoice = typeof table.$inferSelect;
export type NewStarlinkInvoice = typeof table.$inferInsert;

// INV-CPC-SL-26000 onwards — its own Postgres sequence, so two invoices
// sent at the same moment can never share a number.
export async function nextInvoiceNumber(): Promise<string> {
  const result = await db.execute(sql`select nextval('starlink_invoice_number_seq') as n`);
  return `INV-CPC-SL-${result.rows[0].n}`;
}

export async function insertInvoice(invoice: NewStarlinkInvoice): Promise<StarlinkInvoice> {
  const [row] = await db.insert(table).values(invoice).returning();
  return row;
}

export async function updateInvoice(id: string, patch: Partial<NewStarlinkInvoice>): Promise<StarlinkInvoice> {
  const [row] = await db.update(table).set(patch).where(eq(table.id, id)).returning();
  return row;
}

export async function getInvoiceById(id: string): Promise<StarlinkInvoice | undefined> {
  const [row] = await db.select().from(table).where(eq(table.id, id));
  return row;
}

export async function getInvoiceByFileUrl(fileUrl: string): Promise<StarlinkInvoice | undefined> {
  const [row] = await db.select().from(table).where(eq(table.fileUrl, fileUrl));
  return row;
}

export async function getInvoicesForClient(clientId: string): Promise<StarlinkInvoice[]> {
  return db.select().from(table).where(eq(table.clientId, clientId)).orderBy(desc(table.createdAt));
}

export async function getInvoiceByPawapayTransactionId(transactionId: string): Promise<StarlinkInvoice | undefined> {
  const [row] = await db.select().from(table).where(eq(table.pawapayTransactionId, transactionId));
  return row;
}

/** The oldest unpaid (non-proforma) subscription invoice for a kit, if any. */
export async function getOpenSubscriptionInvoice(siteId: string): Promise<StarlinkInvoice | undefined> {
  const rows = await db
    .select()
    .from(table)
    .where(and(eq(table.siteId, siteId), eq(table.kind, "subscription"), eq(table.status, "unpaid"), eq(table.proforma, false)))
    .orderBy(table.createdAt);
  return rows[0];
}

/**
 * Marks an unpaid invoice paid — only if it's still unpaid, so two
 * concurrent confirmations can't both "win". Returns the row when this call
 * did it, undefined when it was already paid/void.
 */
export async function claimInvoicePaid(
  id: string,
  patch: { paidAt: string; paymentNote: string | null; pawapayTransactionId?: string | null }
): Promise<StarlinkInvoice | undefined> {
  const [row] = await db
    .update(table)
    .set({ status: "paid", ...patch })
    .where(and(eq(table.id, id), eq(table.status, "unpaid")))
    .returning();
  return row;
}
