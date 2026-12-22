import { NextRequest, NextResponse } from "next/server";
import type { ZodType } from "zod";
import { verifyPawaPayCallback } from "./verify";
import {
  upsertPawaPayTransaction,
  getPawaPayTransactionByPawaPayId,
  type PawaPayTransactionType,
} from "@/lib/db/payments";
import { applyDepositOutcome } from "./reconcile";
import { reportProblem } from "@/lib/problems/report";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

// Extracts the type-specific id field (checkoutId/depositId/payoutId/
// refundId) into a common shape. Only "deposit" is confirmed against real
// PawaPay docs — the others are still placeholders, see lib/pawapay/schemas.ts.
const ID_FIELD: Record<PawaPayTransactionType, string> = {
  checkout: "checkoutId",
  deposit: "depositId",
  payout: "payoutId",
  refund: "refundId",
};

// Only the confirmed deposit payload shape (payer.accountDetails.phoneNumber)
// is extracted here — checkout/payout/refund keep returning null until their
// real field names are confirmed too.
function extractPayerMsisdn(type: PawaPayTransactionType, data: Record<string, unknown>): string | null {
  if (type !== "deposit") return null;
  const payer = data.payer as { accountDetails?: { phoneNumber?: string } } | undefined;
  return payer?.accountDetails?.phoneNumber ?? null;
}

// Generous relative to the contact/apply forms' 5/min — this is a
// server-to-server webhook, not a human filling out a form, so a burst of
// legitimate callbacks (several payments settling at once) shouldn't get
// throttled. Still bounded, unlike before, so anonymous flooding of an
// unauthenticated request is no longer free.
const RATE_LIMIT_PER_MINUTE = 30;

export async function handlePawaPayCallback(
  req: NextRequest,
  type: PawaPayTransactionType,
  schema: ZodType
): Promise<NextResponse> {
  const ip = getClientIp(req.headers);
  const rate = await checkRateLimit(`pawapay:${type}:${ip}`, RATE_LIMIT_PER_MINUTE, 60_000);
  if (!rate.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const rawBody = await req.text();

  if (!(await verifyPawaPayCallback(req, rawBody))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    console.error(`Invalid PawaPay ${type} callback payload:`, parsed.error.flatten());
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const data = parsed.data as Record<string, unknown>;
  const pawapayId = data[ID_FIELD[type]] as string;

  let saved = false;
  try {
    const status = data.status as string;
    await upsertPawaPayTransaction({
      pawapayId,
      type,
      status,
      amount: (data.amount as string) ?? "0",
      currency: (data.currency as string) ?? "",
      payerMsisdn: extractPayerMsisdn(type, data),
      rawPayload: body,
    });
    saved = true;

    // Only "deposit" has a confirmed domain effect so far (Starlink
    // subscription renewals) — referenceType/referenceId were set at
    // pending-creation time (see lib/actions/starlink.ts), never guessed at
    // from the callback itself.
    if (type === "deposit") {
      const tx = await getPawaPayTransactionByPawaPayId(pawapayId);
      if (tx) await applyDepositOutcome(tx, status);
    }
  } catch (err) {
    console.error(`Failed to persist PawaPay ${type} callback:`, err);
    // Anything failing after this point reports itself (applyDepositOutcome).
    if (!saved) {
      await reportProblem({
        key: `payment.callback:${pawapayId}`,
        severity: "urgent",
        title: "A payment result from pawaPay couldn't be saved",
        details: `${type} ${pawapayId}, pawaPay says ${String(data.status)}. pawaPay tries again for about 15 minutes; after that, check it is up to date.`,
        link: "/admin/financial-transactions",
      });
    }
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
