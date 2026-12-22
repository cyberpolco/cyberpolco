import {
  deleteOldResolvedProblems,
  getOpenProblems,
  getUnreportedProblems,
  resolveProblems,
  setProblemsEmailedAt,
} from "@/lib/db/problems";
import { getAllPawaPayTransactions, IN_PROGRESS_STATUSES, type PawaPayTransaction } from "@/lib/db/payments";
import { checkDepositStatus } from "@/lib/pawapay/client";
import { sendProblemEmail } from "./email";
import { reportProblem } from "./report";

const STUCK_AFTER_MS = 2 * 60 * 60_000;
const STUCK_KEY = "payment.stuck:";
// Asking pawaPay about each one takes a moment; the rest wait a day.
const MAX_NEW_PER_RUN = 20;

const PRODUCT: Record<string, string> = {
  starlink_subscription: "Starlink subscription",
  academy_fee: "Academy course fee",
  academy_registration: "Academy registration",
  donation: "donation",
};

export function isStuckDeposit(tx: Pick<PawaPayTransaction, "type" | "status" | "createdAt">, now: Date): boolean {
  return (
    tx.type === "deposit" &&
    IN_PROGRESS_STATUSES.has(tx.status) &&
    now.getTime() - new Date(tx.createdAt).getTime() > STUCK_AFTER_MS
  );
}

// Read-only: settling the payment stays a person's decision.
async function whatPawaPaySays(pawapayId: string): Promise<string> {
  try {
    const result = await checkDepositStatus(pawapayId);
    if (!result.found) return "pawaPay has no record of it, so nothing was charged.";
    if (result.deposit.status === "COMPLETED") return "pawaPay says it was PAID: settle it as completed.";
    if (result.deposit.status === "FAILED") return "pawaPay says it failed: settle it as failed.";
    return "pawaPay is still processing it.";
  } catch (err) {
    console.error(`Problem digest: status check failed for ${pawapayId}:`, err);
    return "pawaPay couldn't be asked: check its dashboard.";
  }
}

async function updateStuckPayments(now: Date): Promise<void> {
  const [transactions, open] = await Promise.all([getAllPawaPayTransactions(), getOpenProblems()]);
  const stuck = transactions.filter((tx) => isStuckDeposit(tx, now));
  const stuckKeys = new Set(stuck.map((tx) => STUCK_KEY + tx.pawapayId));

  // Settled since: nothing left for anyone to do.
  const over = open.filter((p) => p.key.startsWith(STUCK_KEY) && !stuckKeys.has(p.key));
  await resolveProblems(over.map((p) => p.id), null, now);

  // Reported once each, not again every day.
  const openKeys = new Set(open.map((p) => p.key));
  const fresh = stuck.filter((tx) => !openKeys.has(STUCK_KEY + tx.pawapayId)).slice(0, MAX_NEW_PER_RUN);
  for (const tx of fresh) {
    await reportProblem({
      key: STUCK_KEY + tx.pawapayId,
      severity: "daily",
      title: "A payment is stuck on pending",
      details: `${tx.amount} ${tx.currency}, ${PRODUCT[tx.referenceType ?? ""] ?? "payment"}, started ${tx.createdAt.slice(0, 10)}, pawaPay ID ${tx.pawapayId}. ${await whatPawaPaySays(tx.pawapayId)}`,
      link: "/admin/financial-transactions",
    });
  }
}

/** Emails everything open that nobody has been emailed about yet, if anything. */
export async function sendProblemDigest(now: Date): Promise<{ reported: number; deleted: number }> {
  // Its own failure must not hold back the problems already waiting.
  try {
    await updateStuckPayments(now);
  } catch (err) {
    console.error("Problem digest: stuck payment check failed:", err);
  }

  const waiting = await getUnreportedProblems();
  if (waiting.length > 0) {
    const n = waiting.length;
    await sendProblemEmail(`Daily summary: ${n} problem${n === 1 ? "" : "s"} to look at`, waiting);
    await setProblemsEmailedAt(waiting.map((p) => p.id), now.toISOString());
  }
  return { reported: waiting.length, deleted: await deleteOldResolvedProblems(now) };
}
