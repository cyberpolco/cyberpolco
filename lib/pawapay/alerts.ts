import { reportProblem } from "@/lib/problems/report";

const LINK = "/admin/financial-transactions";

/** A request to pawaPay failed outright, so customers can't start payments. */
export async function reportPawaPayUnreachable(err: unknown): Promise<void> {
  // 400 on the phone number lookup is the customer mistyping their number.
  if (err instanceof Error && /predict provider failed with HTTP 400\b/.test(err.message)) return;
  await reportProblem({
    key: "pawapay.unreachable",
    severity: "urgent",
    title: "Customers can't pay by mobile money",
    details:
      "pawaPay didn't answer or refused our request, so a payment couldn't start. Check pawaPay's status page and dashboard. Nobody was charged.",
    link: LINK,
  });
}

/** pawaPay answered but turned the payment down. */
export async function reportPawaPayRejection(failureCode: string | undefined): Promise<void> {
  if (failureCode === "INVALID_PHONE_NUMBER") return;
  const code = failureCode ?? "no reason given";
  await reportProblem({
    key: `pawapay.rejected:${code}`,
    severity: "urgent",
    title: "pawaPay refused a payment",
    details: `Reason: ${code}. The customer saw an error and wasn't charged. If it keeps happening, contact pawaPay.`,
    link: LINK,
  });
}
