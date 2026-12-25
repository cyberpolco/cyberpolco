import { and, eq, gt, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db } from "./client";
import { academyCourses, academyEnrollments, academyIntakes, pawapayTransactions } from "./schema";
import { IN_PROGRESS_STATUSES } from "./payments";
import type { Intake, IntakeWithPlaces } from "@/lib/academy/intakes";

// A place is taken once the course is paid, straight away on a free course.
// A payment waiting on someone's phone holds one too, for up to a day, so two
// people can't both pay for the last place.
export function takenPlacesQuery(now: Date) {
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const paying = db
    .select({ id: pawapayTransactions.referenceId })
    .from(pawapayTransactions)
    .where(
      and(
        eq(pawapayTransactions.referenceType, "academy_fee"),
        isNotNull(pawapayTransactions.referenceId),
        inArray(pawapayTransactions.status, [...IN_PROGRESS_STATUSES]),
        gt(pawapayTransactions.createdAt, yesterday)
      )
    );
  return db
    .select({ intakeId: academyEnrollments.intakeId, taken: sql<number>`count(*)::int` })
    .from(academyEnrollments)
    .innerJoin(academyCourses, eq(academyCourses.id, academyEnrollments.courseId))
    .where(
      and(
        isNotNull(academyEnrollments.intakeId),
        or(
          eq(academyEnrollments.feePaid, true),
          sql`coalesce(${academyCourses.selfPacedFeeCents}, 0) = 0 and coalesce(${academyCourses.classroomFeeCents}, 0) = 0`,
          inArray(academyEnrollments.id, paying)
        )
      )
    )
    .groupBy(academyEnrollments.intakeId);
}

async function getTakenPlaces(): Promise<Map<string, number>> {
  const rows = await takenPlacesQuery(new Date());
  return new Map(rows.map((r) => [r.intakeId!, r.taken]));
}

/** Every intake of every course, soonest first. */
export async function getIntakes(): Promise<IntakeWithPlaces[]> {
  const [intakes, taken] = await Promise.all([
    db.select().from(academyIntakes).orderBy(academyIntakes.startDate),
    getTakenPlaces(),
  ]);
  return intakes.map((i) => ({ ...i, taken: taken.get(i.id) ?? 0 }));
}

export async function getIntakeById(id: string): Promise<Intake | undefined> {
  const [row] = await db.select().from(academyIntakes).where(eq(academyIntakes.id, id));
  return row;
}

export async function saveIntake(intake: Intake): Promise<void> {
  await db.insert(academyIntakes).values(intake).onConflictDoUpdate({ target: academyIntakes.id, set: intake });
}

/** False if learners are in it: they would lose their dates. */
export async function deleteIntake(id: string): Promise<boolean> {
  const [learner] = await db
    .select({ id: academyEnrollments.id })
    .from(academyEnrollments)
    .where(eq(academyEnrollments.intakeId, id))
    .limit(1);
  if (learner) return false;
  await db.delete(academyIntakes).where(eq(academyIntakes.id, id));
  return true;
}

/** After an intake's teacher changed: its learners follow, except those who have another teacher. */
export async function setIntakeLearnersTeacher(
  intakeId: string,
  previousTeacherId: string | null,
  teacherId: string
): Promise<void> {
  await db
    .update(academyEnrollments)
    .set({ teacherId })
    .where(
      and(
        eq(academyEnrollments.intakeId, intakeId),
        previousTeacherId
          ? or(isNull(academyEnrollments.teacherId), eq(academyEnrollments.teacherId, previousTeacherId))
          : isNull(academyEnrollments.teacherId)
      )
    );
}
