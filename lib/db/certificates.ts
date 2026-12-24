import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "./client";
import { academyCertificates } from "./schema";

export type Certificate = typeof academyCertificates.$inferSelect;

export async function getCertificateByNumber(number: string): Promise<Certificate | undefined> {
  const [row] = await db.select().from(academyCertificates).where(eq(academyCertificates.number, number));
  return row;
}

export async function getCertificateById(id: string): Promise<Certificate | undefined> {
  const [row] = await db.select().from(academyCertificates).where(eq(academyCertificates.id, id));
  return row;
}

/** Newest first, revoked ones included. */
export async function getCertificatesForEnrollment(enrollmentId: string): Promise<Certificate[]> {
  return db
    .select()
    .from(academyCertificates)
    .where(eq(academyCertificates.enrollmentId, enrollmentId))
    .orderBy(desc(academyCertificates.issuedAt));
}

export async function getCertificates(): Promise<Certificate[]> {
  return db.select().from(academyCertificates).orderBy(desc(academyCertificates.issuedAt));
}

/** False if the number is taken or the student already has a valid certificate for the course. */
export async function createCertificate(certificate: Certificate): Promise<boolean> {
  const rows = await db
    .insert(academyCertificates)
    .values(certificate)
    .onConflictDoNothing()
    .returning({ id: academyCertificates.id });
  return rows.length > 0;
}

/** False if it was already revoked. */
export async function revokeCertificate(id: string, by: string, reason: string): Promise<boolean> {
  const rows = await db
    .update(academyCertificates)
    .set({ revokedAt: new Date().toISOString(), revokedBy: by, revokeReason: reason })
    .where(and(eq(academyCertificates.id, id), isNull(academyCertificates.revokedAt)))
    .returning({ id: academyCertificates.id });
  return rows.length > 0;
}
