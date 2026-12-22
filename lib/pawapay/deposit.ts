import crypto from "crypto";
import { PHONE_REGEX } from "@/lib/validation/phone";
import { initiateDeposit, predictProvider, checkDepositStatus } from "./client";
import {
  createPendingPawaPayTransaction,
  markPawaPayTransactionStatus,
  type PawaPayTransaction,
  type PaymentReferenceType,
} from "@/lib/db/payments";
import { applyDepositOutcome } from "./reconcile";
import { reportPawaPayRejection, reportPawaPayUnreachable } from "./alerts";

// Why a deposit couldn't be started, as a code rather than a message so
// public (bilingual) callers can translate it — the admin-side flows in
// lib/actions/starlink.ts / academy.ts predate this and keep their own
// English messages.
export type DepositFailure = "phone_invalid" | "phone_not_drc" | "provider_unreachable" | "rejected";

// The predict-provider → pending row → initiate sequence shared by every
// self-service PawaPay payment, with the same DRC-only/USD rules as the
// existing Starlink and Academy Pay buttons.
export async function startMobileMoneyDeposit(input: {
  phoneNumber: string;
  amountCents: number;
  referenceType: PaymentReferenceType;
  referenceId: string;
  customerMessage: string;
}): Promise<{ ok: true; depositId: string } | { ok: false; reason: DepositFailure }> {
  if (!PHONE_REGEX.test(input.phoneNumber)) return { ok: false, reason: "phone_invalid" };

  let prediction;
  try {
    prediction = await predictProvider(input.phoneNumber);
  } catch (err) {
    console.error("PawaPay predict-provider failed:", err);
    await reportPawaPayUnreachable(err);
    return { ok: false, reason: "phone_invalid" };
  }
  if (prediction.country !== "COD") return { ok: false, reason: "phone_not_drc" };

  const amount = (input.amountCents / 100).toFixed(2);
  const depositId = crypto.randomUUID();

  await createPendingPawaPayTransaction({
    pawapayId: depositId,
    type: "deposit",
    amount,
    currency: "USD",
    payerMsisdn: prediction.phoneNumber,
    referenceType: input.referenceType,
    referenceId: input.referenceId,
  });

  let result;
  try {
    result = await initiateDeposit({
      depositId,
      phoneNumber: prediction.phoneNumber,
      provider: prediction.provider,
      amount,
      currency: "USD",
      customerMessage: input.customerMessage,
    });
  } catch (err) {
    await markPawaPayTransactionStatus(depositId, "FAILED", {});
    console.error("PawaPay initiate deposit failed:", err);
    await reportPawaPayUnreachable(err);
    return { ok: false, reason: "provider_unreachable" };
  }

  if (result.status === "REJECTED") {
    await markPawaPayTransactionStatus(depositId, "REJECTED", result.failureReason ?? {});
    await reportPawaPayRejection(result.failureReason?.failureCode);
    return { ok: false, reason: "rejected" };
  }

  return { ok: true, depositId };
}

// Status-poll fallback for a deposit the webhook hasn't settled yet — same
// as refreshAcademyDepositStatusAction's body, minus the caller-specific
// ownership checks, which the caller must already have done.
export async function refreshDepositStatus(tx: PawaPayTransaction): Promise<string> {
  if (tx.status === "COMPLETED" || tx.status === "FAILED" || tx.status === "REJECTED") return tx.status;

  const result = await checkDepositStatus(tx.pawapayId);
  if (!result.found) return tx.status;

  if (result.deposit.status === "COMPLETED" || result.deposit.status === "FAILED") {
    await markPawaPayTransactionStatus(
      tx.pawapayId,
      result.deposit.status,
      result.deposit,
      result.deposit.payer?.accountDetails?.phoneNumber ?? null
    );
    await applyDepositOutcome(tx, result.deposit.status);
  }
  return result.deposit.status;
}
