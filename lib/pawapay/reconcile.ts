import { applyStarlinkDepositPayment } from "@/lib/invoices/service";
import { markEnrollmentFeePaid } from "@/lib/db/academy";
import { redeemReferralRewardForDeposit } from "@/lib/db/referrals";
import { getPawaPayTransactionByPawaPayId, markPawaPayTransactionStatus, type PawaPayTransaction, type PaymentReferenceType } from "@/lib/db/payments";
import { generateReceiptForDeposit } from "@/lib/receipts/generate";
import { activateAcademyApplicationFromPayment } from "@/lib/academy/registration";
import { setAcademyApplicationStatus, getAcademyApplicationById } from "@/lib/db/academy-applications";
import { getDonationById, setDonationStatus } from "@/lib/db/donations";
import { completeDonationFromPayment } from "@/lib/donations/complete";
import { reportProblem } from "@/lib/problems/report";

// The fields applyDepositOutcome/generateReceiptForDeposit actually need —
// narrower than the full PawaPayTransaction row so callers building a
// partial/mocked transaction (tests) aren't forced to fill in every column.
export type DepositTransaction = Pick<
  PawaPayTransaction,
  "id" | "pawapayId" | "referenceType" | "referenceId" | "amount" | "currency"
>;

// Applies the domain-level effect of a deposit reaching a final status.
// Called from both the webhook callback handler and each feature's
// status-poll fallback (see lib/actions/starlink.ts, lib/actions/academy.ts)
// — a payment resolves the same way regardless of which one notices first,
// and both paths are idempotent. Takes the full transaction (not just
// referenceType/referenceId) so it can also generate a receipt from the
// same amount/currency/pawapayId, all in this one choke point.
export async function applyDepositOutcome(transaction: DepositTransaction, status: string): Promise<void> {
  try {
    await applyOutcome(transaction, status);
  } catch (err) {
    // The transaction already says COMPLETED, so a later status poll won't
    // try again: someone has to look.
    if (status === "COMPLETED") await reportPaidButNotApplied(transaction);
    throw err;
  }
}

const NOT_APPLIED: Record<PaymentReferenceType, { details: string; link: string }> = {
  starlink_subscription: {
    details: "Starlink subscription: check the kit's invoice is marked paid and its next period moved on.",
    link: "/admin/starlink",
  },
  academy_fee: { details: "Course fee: check the student's course is marked paid.", link: "/admin/academy/students" },
  academy_registration: {
    details: "Academy registration: check the application, and approve it if the account wasn't created.",
    link: "/admin/academy/applications",
  },
  donation: { details: "Donation: check it shows as completed and the donor was thanked.", link: "/admin/donations" },
};

async function reportPaidButNotApplied(transaction: DepositTransaction): Promise<void> {
  if (!transaction.referenceType) return;
  const { details, link } = NOT_APPLIED[transaction.referenceType];
  await reportProblem({
    key: `payment.not_applied:${transaction.pawapayId}`,
    severity: "urgent",
    title: "A customer paid, but the payment wasn't fully recorded",
    details: `${transaction.amount} ${transaction.currency}, pawaPay ID ${transaction.pawapayId}. ${details}`,
    link,
  });
}

async function applyOutcome(transaction: DepositTransaction, status: string): Promise<void> {
  if (!transaction.referenceType || !transaction.referenceId) return;

  // Only registrations react to a failure: the applicant has no account
  // yet, so the application itself is the only place to show "try again".
  if (status === "FAILED" && transaction.referenceType === "academy_registration") {
    const application = await getAcademyApplicationById(transaction.referenceId);
    if (application?.status === "pending_payment") {
      await setAcademyApplicationStatus(application.id, "payment_failed");
    }
    return;
  }
  // Same for a donation: the status page offers "try again".
  if (status === "FAILED" && transaction.referenceType === "donation") {
    const donation = await getDonationById(transaction.referenceId);
    if (donation?.status === "pending_payment") await setDonationStatus(donation.id, "payment_failed");
    return;
  }
  if (status !== "COMPLETED") return;

  if (transaction.referenceType === "starlink_subscription") {
    // Settles the kit's invoice (or records a paid one) and moves its
    // billing period on — once per deposit, however often it's reported.
    await applyStarlinkDepositPayment(transaction);
  } else if (transaction.referenceType === "academy_fee") {
    await markEnrollmentFeePaid(transaction.referenceId);
    // Uses up a refer-a-friend discount if this deposit reserved one.
    await redeemReferralRewardForDeposit(transaction.pawapayId, transaction.referenceId);
  } else if (transaction.referenceType === "academy_registration") {
    // Activation emails the login details with the receipt inside the same
    // PDF; generateReceiptForDeposit below then finds it already issued and
    // only sends its own receipt email if activation didn't.
    await activateAcademyApplicationFromPayment(transaction.referenceId, transaction);
  } else if (transaction.referenceType === "donation") {
    // Donations get a personal thank-you from the co-founder instead of a
    // receipt (company decision 2026-12-19) — so stop before the receipt.
    await completeDonationFromPayment(transaction);
    return;
  }

  // A receipt is a nice-to-have — never allowed to block "the payment was
  // marked paid" above, which already succeeded.
  try {
    await generateReceiptForDeposit(transaction);
  } catch (err) {
    console.error("Failed to auto-generate receipt for deposit:", err);
    await reportProblem({
      key: `receipt.failed:${transaction.pawapayId}`,
      severity: "urgent",
      title: "A receipt couldn't be created",
      details: `The payment itself is recorded: ${transaction.amount} ${transaction.currency}, pawaPay ID ${transaction.pawapayId}. The customer has no receipt yet.`,
      link: "/admin/financial-transactions",
    });
  }
}

// Super-admin-only escape hatch for a transaction that's stuck (webhook lost
// and the status-poll fallback also never resolved it) — forces the same
// outcome a real webhook/poll would have applied, via applyDepositOutcome,
// so a manual override behaves identically to the automatic path. The
// override is recorded in rawPayload for audit purposes; it never overwrites
// whatever PawaPay itself last reported there.
export async function manuallyReconcileDeposit(
  pawapayId: string,
  outcome: "COMPLETED" | "FAILED",
  actor: { userId: string }
): Promise<void> {
  const transaction = await getPawaPayTransactionByPawaPayId(pawapayId);
  if (!transaction) return;

  const rawPayload = {
    ...(typeof transaction.rawPayload === "object" && transaction.rawPayload ? transaction.rawPayload : {}),
    manualReconciliation: { by: actor.userId, at: new Date().toISOString(), outcome },
  };
  await markPawaPayTransactionStatus(pawapayId, outcome, rawPayload);

  if (outcome === "COMPLETED") {
    await applyDepositOutcome(transaction, "COMPLETED");
  }
}
