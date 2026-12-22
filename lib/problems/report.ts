import { claimProblemEmail, recordProblem, setProblemsEmailedAt, type ProblemInput } from "@/lib/db/problems";
import { sendProblemEmail } from "./email";

const QUIET_MS = 60 * 60_000;

// Only used when the database can't be reached, so an outage doesn't send
// an email per request. Per server instance, which is good enough for that.
const emailedWithoutDb = new Map<string, number>();

/**
 * Tells the team something failed in the background. Shown on the super
 * admin dashboard; "urgent" (money or access) is also emailed straight away,
 * "daily" waits for the daily summary. The same `key` is emailed at most
 * once an hour.
 *
 * Never throws: it's called where something has already gone wrong. Never
 * pass error messages (a database error can contain personal data), names,
 * passwords or links with tokens. The caller logs the error itself.
 */
export async function reportProblem(problem: ProblemInput): Promise<void> {
  const now = new Date();
  let id: string;
  try {
    id = (await recordProblem(problem, now)).id;
    if (problem.severity !== "urgent" || !(await claimProblemEmail(id, now, QUIET_MS))) return;
  } catch (err) {
    console.error(`Problem report: failed to save ${problem.key}:`, err);
    if (problem.severity === "urgent") await emailWithoutDb(problem, now);
    return;
  }

  try {
    await sendProblemEmail(problem.title, [{ ...problem, count: 1, lastAt: now.toISOString() }]);
  } catch (err) {
    console.error(`Problem report: failed to email ${problem.key}:`, err);
    // Back in the queue, so the daily summary tries again.
    await setProblemsEmailedAt([id], null).catch((e) => console.error("Problem report: failed to requeue:", e));
  }
}

async function emailWithoutDb(problem: ProblemInput, now: Date): Promise<void> {
  const last = emailedWithoutDb.get(problem.key);
  if (last !== undefined && now.getTime() - last < QUIET_MS) return;
  emailedWithoutDb.set(problem.key, now.getTime());
  try {
    await sendProblemEmail(problem.title, [{ ...problem, count: 1, lastAt: now.toISOString() }]);
  } catch (err) {
    console.error(`Problem report: failed to email ${problem.key}:`, err);
  }
}
