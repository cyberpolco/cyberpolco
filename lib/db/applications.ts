import { eq } from "drizzle-orm";
import { db } from "./client";
import { applications as applicationsTable } from "./schema";
import { STAGES, type Stage, type Application, type StageDetails } from "@/lib/types/applications";
import { monthlyTrend } from "@/lib/utils/monthly-trend";

export { STAGES, type Stage, type Application };

export async function getApplications(): Promise<Application[]> {
  const items = await db.select().from(applicationsTable);
  return items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function getApplicationById(id: string): Promise<Application | undefined> {
  const [record] = await db.select().from(applicationsTable).where(eq(applicationsTable.id, id));
  return record;
}

export async function addApplication(
  application: Omit<Application, "id" | "createdAt" | "stage" | "notes" | "stageDetails">
): Promise<Application> {
  const [record] = await db
    .insert(applicationsTable)
    .values({
      ...application,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    })
    .returning();
  return record;
}

export async function updateApplicationStage(id: string, stage: Stage): Promise<Application> {
  const [record] = await db
    .update(applicationsTable)
    .set({ stage })
    .where(eq(applicationsTable.id, id))
    .returning();
  return record;
}

// Moves the candidate and, when given, records what HR set for that stage.
export async function updateApplicationStageWithDetails(
  id: string,
  stage: Stage,
  stageDetails: StageDetails
): Promise<Application> {
  const [record] = await db
    .update(applicationsTable)
    .set({ stage, stageDetails })
    .where(eq(applicationsTable.id, id))
    .returning();
  return record;
}

export async function updateApplicationNotes(id: string, notes: string): Promise<Application> {
  const [record] = await db
    .update(applicationsTable)
    .set({ notes })
    .where(eq(applicationsTable.id, id))
    .returning();
  return record;
}

export async function deleteApplication(id: string): Promise<void> {
  await db.delete(applicationsTable).where(eq(applicationsTable.id, id));
}

export type ApplicationsStats = {
  byStage: { label: string; value: number }[];
  perMonth: { label: string; value: number }[];
};

export function computeApplicationsStats(applications: Application[]): ApplicationsStats {
  return {
    byStage: STAGES.map((s) => ({
      label: s.label,
      value: applications.filter((a) => a.stage === s.value).length,
    })),
    perMonth: monthlyTrend(applications),
  };
}

export async function getApplicationsStats(): Promise<ApplicationsStats> {
  return computeApplicationsStats(await getApplications());
}
