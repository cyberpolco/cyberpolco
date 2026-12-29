import { and, count, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "./client";
import { academyEnrollments, issueReports, starlinkClients } from "./schema";
import type { ReporterType, ReportStatus } from "@/lib/reports/rules";

export type IssueReport = typeof issueReports.$inferSelect;
export type Reporter = { code: string; name: string; email: string; phone: string };

export async function createReport(
  report: Pick<IssueReport, "id" | "reporterType" | "reporterId" | "subjectId" | "subjectName" | "category" | "message">
): Promise<void> {
  const now = new Date().toISOString();
  await db.insert(issueReports).values({ ...report, createdAt: now, updatedAt: now });
}

const byReporter = (type: ReporterType, reporterId: string) =>
  and(eq(issueReports.reporterType, type), eq(issueReports.reporterId, reporterId));

/** One person's reports, newest first. Holds the private note: never pass it to them. */
export async function getReportsBy(type: ReporterType, reporterId: string): Promise<IssueReport[]> {
  return db.select().from(issueReports).where(byReporter(type, reporterId)).orderBy(desc(issueReports.createdAt));
}

export async function countOpenReportsBy(type: ReporterType, reporterId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(issueReports)
    .where(and(byReporter(type, reporterId), ne(issueReports.status, "resolved")));
  return row.n;
}

/** Reports from these kinds of people: unresolved first, then newest. */
export async function getReports(types: ReporterType[]): Promise<IssueReport[]> {
  if (types.length === 0) return [];
  return db
    .select()
    .from(issueReports)
    .where(inArray(issueReports.reporterType, types))
    .orderBy(sql`${issueReports.status} = 'resolved'`, desc(issueReports.createdAt));
}

/** Current contact details of whoever sent these reports, by reporterId. */
export async function getReporters(reports: IssueReport[]): Promise<Map<string, Reporter>> {
  const idsOf = (type: ReporterType) => [
    ...new Set(reports.filter((r) => r.reporterType === type).map((r) => r.reporterId)),
  ];
  const studentIds = idsOf("student");
  const clientIds = idsOf("client");
  const [students, clients] = await Promise.all([
    studentIds.length
      ? db
          .select({
            id: academyEnrollments.studentId,
            code: academyEnrollments.studentId,
            name: academyEnrollments.studentName,
            email: academyEnrollments.email,
            phone: academyEnrollments.phone,
          })
          .from(academyEnrollments)
          .where(inArray(academyEnrollments.studentId, studentIds))
      : [],
    clientIds.length
      ? db
          .select({
            id: starlinkClients.id,
            code: starlinkClients.clientId,
            name: starlinkClients.name,
            email: starlinkClients.email,
            phone: starlinkClients.phone,
          })
          .from(starlinkClients)
          .where(inArray(starlinkClients.id, clientIds))
      : [],
  ]);
  return new Map([...students, ...clients].map(({ id, ...reporter }) => [id, reporter]));
}

export async function countNewReports(types: ReporterType[]): Promise<number> {
  if (types.length === 0) return 0;
  const [row] = await db
    .select({ n: count() })
    .from(issueReports)
    .where(and(inArray(issueReports.reporterType, types), eq(issueReports.status, "new")));
  return row.n;
}

/** Undefined when there is no such report among `types`, the ones this person may handle. */
export async function updateReport(
  id: string,
  types: ReporterType[],
  changes: { answer: string; staffNote: string; status?: ReportStatus; by: string }
): Promise<IssueReport | undefined> {
  if (types.length === 0) return undefined;
  const { status, by, ...texts } = changes;
  const now = new Date().toISOString();
  const resolved = status === "resolved";
  const [row] = await db
    .update(issueReports)
    .set({
      ...texts,
      updatedAt: now,
      ...(status && { status, resolvedAt: resolved ? now : null, resolvedBy: resolved ? by : null }),
    })
    .where(and(eq(issueReports.id, id), inArray(issueReports.reporterType, types)))
    .returning();
  return row;
}

export async function deleteReport(id: string): Promise<void> {
  await db.delete(issueReports).where(eq(issueReports.id, id));
}

/** For when the student or client is deleted. */
export async function deleteReportsBy(type: ReporterType, reporterId: string): Promise<void> {
  await db.delete(issueReports).where(byReporter(type, reporterId));
}
