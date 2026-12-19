import { eq, asc } from "drizzle-orm";
import { db } from "./client";
import { clientLogos as clientLogosTable } from "./schema";

export type ClientLogo = typeof clientLogosTable.$inferSelect;

export async function getClientLogos(): Promise<ClientLogo[]> {
  return db
    .select()
    .from(clientLogosTable)
    .orderBy(asc(clientLogosTable.displayOrder), asc(clientLogosTable.name));
}

export async function getVisibleClientLogos(): Promise<ClientLogo[]> {
  return db
    .select()
    .from(clientLogosTable)
    .where(eq(clientLogosTable.visible, true))
    .orderBy(asc(clientLogosTable.displayOrder), asc(clientLogosTable.name));
}

export async function getClientLogoById(id: string): Promise<ClientLogo | undefined> {
  const [row] = await db.select().from(clientLogosTable).where(eq(clientLogosTable.id, id));
  return row;
}

export async function saveClientLogo(logo: ClientLogo): Promise<void> {
  await db
    .insert(clientLogosTable)
    .values(logo)
    .onConflictDoUpdate({ target: clientLogosTable.id, set: logo });
}

export async function deleteClientLogo(id: string): Promise<void> {
  await db.delete(clientLogosTable).where(eq(clientLogosTable.id, id));
}

export async function getNextClientLogoDisplayOrder(): Promise<number> {
  const rows = await getClientLogos();
  return rows.length === 0 ? 0 : Math.max(...rows.map((r) => r.displayOrder)) + 1;
}
