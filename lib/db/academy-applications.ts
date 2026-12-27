import { and, desc, eq, inArray, isNull, lt, notExists, notInArray, sql } from "drizzle-orm";
import { db } from "./client";
import { academyApplications as academyApplicationsTable, pawapayTransactions, receipts } from "./schema";

export type AcademyApplicationStatus = "pending_payment" | "payment_failed" | "paid" | "completed" | "rejected";

export type AcademyApplication = {
  id: string;
  token: string;
  status: AcademyApplicationStatus;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  locale: "fr" | "en";
  courseIds: string[];
  answers: Record<string, string>;
  feeCents: number;
  studentId: string | null;
  userId: string | null;
  createdAt: string;
  updatedAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  referralCode: string | null;
  teacherId: string | null;
  // Course id -> intake id, for the courses that have intakes.
  intakeIds: Record<string, string>;
  whatsappOptIn: boolean;
  termsVersion: string | null;
  termsAgreedAt: string | null;
};

export async function createAcademyApplication(application: AcademyApplication): Promise<void> {
  await db.insert(academyApplicationsTable).values(application);
}

export async function getAcademyApplications(): Promise<AcademyApplication[]> {
  return db.select().from(academyApplicationsTable).orderBy(desc(academyApplicationsTable.createdAt));
}

export async function getAcademyApplicationById(id: string): Promise<AcademyApplication | undefined> {
  const [row] = await db.select().from(academyApplicationsTable).where(eq(academyApplicationsTable.id, id));
  return row;
}

export async function getAcademyApplicationByToken(token: string): Promise<AcademyApplication | undefined> {
  const [row] = await db.select().from(academyApplicationsTable).where(eq(academyApplicationsTable.token, token));
  return row;
}

export async function setAcademyApplicationStatus(
  id: string,
  status: AcademyApplicationStatus,
  extra: Partial<Pick<AcademyApplication, "studentId" | "userId" | "reviewedBy" | "reviewedAt" | "reviewNote">> = {}
): Promise<void> {
  await db
    .update(academyApplicationsTable)
    .set({ status, ...extra, updatedAt: new Date().toISOString() })
    .where(eq(academyApplicationsTable.id, id));
}

// Moves the application into "paid" only if it's still in one of `from` —
// a single conditional UPDATE, so when the webhook and the status-poll
// fallback both report the same completed payment, exactly one of them gets
// the row back and goes on to activate it.
export async function claimAcademyApplicationForActivation(
  id: string,
  from: AcademyApplicationStatus[]
): Promise<AcademyApplication | undefined> {
  const [row] = await db
    .update(academyApplicationsTable)
    .set({ status: "paid", updatedAt: new Date().toISOString() })
    .where(and(eq(academyApplicationsTable.id, id), inArray(academyApplicationsTable.status, from)))
    .returning();
  return row;
}

// An application for this email that hasn't reached an account (or a
// rejection) yet — a second form submission continues it rather than
// creating a parallel one that could end up as a second paid account.
export async function getOpenAcademyApplicationByEmail(email: string): Promise<AcademyApplication | undefined> {
  const [row] = await db
    .select()
    .from(academyApplicationsTable)
    .where(
      and(
        sql`lower(${academyApplicationsTable.email}) = ${email.trim().toLowerCase()}`,
        inArray(academyApplicationsTable.status, ["pending_payment", "payment_failed", "paid"])
      )
    )
    .orderBy(desc(academyApplicationsTable.createdAt))
    .limit(1);
  return row;
}

// Only the applicant-editable fields, for a re-submission of an open
// application (see getOpenAcademyApplicationByEmail).
export async function updateAcademyApplicationDetails(
  id: string,
  details: Pick<AcademyApplication, "firstName" | "lastName" | "phone" | "locale" | "courseIds" | "intakeIds" | "answers" | "whatsappOptIn" | "termsVersion" | "termsAgreedAt"> &
    Partial<Pick<AcademyApplication, "referralCode" | "teacherId">>
): Promise<void> {
  await db
    .update(academyApplicationsTable)
    .set({ ...details, updatedAt: new Date().toISOString() })
    .where(eq(academyApplicationsTable.id, id));
}

export const ABANDONED_APPLICATION_MONTHS = 6;

export function abandonedApplicationCutoff(now: Date): string {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - ABANDONED_APPLICATION_MONTHS);
  return cutoff.toISOString();
}

// Applications that were never paid, or were rejected, and haven't changed
// for 6 months. Never one that became (or started becoming) a learner, or
// that has a receipt or any payment that didn't clearly fail: those are
// financial records, e.g. someone who paid and was then rejected.
export function deleteAbandonedApplicationsQuery(now: Date) {
  return db
    .delete(academyApplicationsTable)
    .where(
      and(
        inArray(academyApplicationsTable.status, ["pending_payment", "payment_failed", "rejected"]),
        lt(academyApplicationsTable.updatedAt, abandonedApplicationCutoff(now)),
        isNull(academyApplicationsTable.studentId),
        isNull(academyApplicationsTable.userId),
        notExists(
          db
            .select({ one: sql`1` })
            .from(pawapayTransactions)
            .where(
              and(
                eq(pawapayTransactions.referenceType, "academy_registration"),
                eq(pawapayTransactions.referenceId, academyApplicationsTable.id),
                notInArray(pawapayTransactions.status, ["FAILED", "REJECTED"])
              )
            )
        ),
        notExists(
          db
            .select({ one: sql`1` })
            .from(receipts)
            .where(
              and(eq(receipts.referenceType, "academy_registration"), eq(receipts.referenceId, academyApplicationsTable.id))
            )
        )
      )
    )
    .returning({ id: academyApplicationsTable.id });
}

export async function deleteAbandonedApplications(now: Date): Promise<number> {
  return (await deleteAbandonedApplicationsQuery(now)).length;
}

/** The language a learner registered in; undefined if staff enrolled them. */
export async function getRegistrationLocale(studentId: string): Promise<"fr" | "en" | undefined> {
  const [row] = await db
    .select({ locale: academyApplicationsTable.locale })
    .from(academyApplicationsTable)
    .where(eq(academyApplicationsTable.studentId, studentId))
    .limit(1);
  return row?.locale;
}
