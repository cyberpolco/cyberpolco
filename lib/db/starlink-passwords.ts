import { and, eq } from "drizzle-orm";
import { db } from "./client";
import { pendingChanges, starlinkClients } from "./schema";
import { hasPlainPasswords, withEncryptedPasswords } from "@/lib/starlink/site-passwords";
import type { StarlinkClient } from "./starlink";

/**
 * Encrypts passwords saved before encryption existed, in client records and
 * in every proposed edit, reviewed ones included. A row someone changes in
 * the meantime is skipped rather than overwritten; the next run gets it.
 */
export async function encryptStoredPasswords(): Promise<number> {
  let converted = 0;

  for (const client of await db.select().from(starlinkClients)) {
    if (!hasPlainPasswords(client)) continue;
    const updated = await db
      .update(starlinkClients)
      .set({ sites: withEncryptedPasswords(client).sites })
      .where(and(eq(starlinkClients.id, client.id), eq(starlinkClients.sites, client.sites)))
      .returning({ id: starlinkClients.id });
    converted += updated.length;
  }

  const changes = await db.select().from(pendingChanges).where(eq(pendingChanges.targetTable, "starlink_client"));
  for (const change of changes) {
    const proposed = change.proposedData as StarlinkClient;
    if (!hasPlainPasswords(proposed)) continue;
    // A proposal's data is never edited after it is submitted.
    await db
      .update(pendingChanges)
      .set({ proposedData: withEncryptedPasswords(proposed) })
      .where(eq(pendingChanges.id, change.id));
    converted++;
  }

  return converted;
}
