"use server";

import crypto from "crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { PHONE_REGEX } from "@/lib/validation/phone";
import { requireRole } from "@/lib/auth/rbac";
import {
  createDonation,
  getDonationById,
  getDonationByToken,
  setDonationHiddenByStaff,
  setDonationStatus,
  type Donation,
  type DonationStatus,
} from "@/lib/db/donations";
import { getPawaPayTransactionsForReference, IN_PROGRESS_STATUSES } from "@/lib/db/payments";
import { startMobileMoneyDeposit, refreshDepositStatus, type DepositFailure } from "@/lib/pawapay/deposit";
import { DONATION_LIMITS } from "@/lib/donations/limits";

// Codes the bilingual page translates (messages.donate.errors.*).
export type DonationError = DepositFailure | "invalid" | "amount" | "captcha" | "rate_limited" | "not_found" | "already_pending";

const submissionSchema = z.object({
  amount: z.coerce.number().finite(),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email().max(200),
  phone: z.string().trim().regex(PHONE_REGEX),
  message: z.string().trim().max(DONATION_LIMITS.messageMaxLength).default(""),
  showOnWall: z.string().optional(),
  whatsappOptIn: z.string().optional(),
  locale: z.enum(["fr", "en"]),
  turnstileToken: z.string().default(""),
  // Honeypot — see components/forms/ContactForm.tsx.
  website: z.string().default(""),
});

// PawaPay's customerMessage must be 4-22 characters; it shows on the
// donor's phone when they approve the payment.
const CUSTOMER_MESSAGE = "Cyber PolCo donation";

async function rateLimit(key: string, limit: number): Promise<boolean> {
  const ip = getClientIp(await headers());
  return (await checkRateLimit(`donate:${key}:${ip}`, limit, 60_000)).success;
}

export async function submitDonationAction(
  formData: FormData
): Promise<{ ok: true; token: string; paymentError?: DepositFailure } | { ok: false; error: DonationError }> {
  if (!(await rateLimit("submit", 5))) return { ok: false, error: "rate_limited" };

  const parsed = submissionSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, error: "invalid" };
  const input = parsed.data;

  // Whole cents only, inside the allowed range.
  const amountCents = Math.round(input.amount * 100);
  if (
    Math.abs(input.amount * 100 - amountCents) > 1e-6 ||
    amountCents < DONATION_LIMITS.minCents ||
    amountCents > DONATION_LIMITS.maxCents
  ) {
    return { ok: false, error: "amount" };
  }

  // Pretend success to bots without creating anything.
  if (input.website) return { ok: true, token: crypto.randomBytes(24).toString("base64url") };

  const ip = getClientIp(await headers());
  if (!(await verifyTurnstileToken(input.turnstileToken, ip))) return { ok: false, error: "captcha" };

  const now = new Date().toISOString();
  const donation: Donation = {
    id: crypto.randomUUID(),
    token: crypto.randomBytes(24).toString("base64url"),
    status: "pending_payment",
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    phone: input.phone,
    amountCents,
    message: input.message || null,
    showOnWall: input.showOnWall === "on",
    hiddenByStaff: false,
    locale: input.locale,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    thankedAt: null,
    whatsappOptIn: input.whatsappOptIn === "on",
  };
  await createDonation(donation);

  const deposit = await startDeposit(donation, input.phone);
  // Saved either way, so the donor lands on their status page and can retry
  // from there instead of filling in the form again.
  return deposit.ok ? { ok: true, token: donation.token } : { ok: true, token: donation.token, paymentError: deposit.reason };
}

async function startDeposit(donation: Donation, phoneNumber: string) {
  const result = await startMobileMoneyDeposit({
    phoneNumber,
    amountCents: donation.amountCents,
    referenceType: "donation",
    referenceId: donation.id,
    customerMessage: CUSTOMER_MESSAGE,
  });
  if (!result.ok) await setDonationStatus(donation.id, "payment_failed");
  else if (donation.status !== "pending_payment") await setDonationStatus(donation.id, "pending_payment");
  return result;
}

export async function retryDonationPaymentAction(
  token: string,
  phoneNumber: string
): Promise<{ ok: true } | { ok: false; error: DonationError }> {
  if (!(await rateLimit("retry", 5))) return { ok: false, error: "rate_limited" };

  const donation = await getDonationByToken(token);
  if (!donation || donation.status !== "payment_failed") return { ok: false, error: "not_found" };

  const history = await getPawaPayTransactionsForReference("donation", donation.id);
  if (history.some((t) => IN_PROGRESS_STATUSES.has(t.status))) return { ok: false, error: "already_pending" };

  const result = await startDeposit(donation, phoneNumber.trim());
  return result.ok ? { ok: true } : { ok: false, error: result.reason };
}

// Polled by the status page. The token is the donor's only credential, so
// this reveals nothing beyond their own donation's status.
export async function getDonationStatusAction(token: string): Promise<{ status: DonationStatus | null }> {
  const donation = await getDonationByToken(token);
  if (!donation) return { status: null };

  if (donation.status === "pending_payment" && (await rateLimit("status", 60))) {
    const [latest] = await getPawaPayTransactionsForReference("donation", donation.id);
    if (latest && IN_PROGRESS_STATUSES.has(latest.status)) {
      try {
        await refreshDepositStatus(latest);
      } catch (err) {
        console.error("Donation deposit status check failed:", err);
      }
      return { status: (await getDonationByToken(token))?.status ?? null };
    }
  }
  return { status: donation.status };
}

// Admin: take a name off (or back onto) the public supporters wall.
export async function toggleDonationWallAction(formData: FormData) {
  await requireRole(["super_admin"]);
  const donation = await getDonationById(String(formData.get("id") || ""));
  if (!donation) return;
  await setDonationHiddenByStaff(donation.id, !donation.hiddenByStaff);
  revalidatePath("/admin/donations");
  revalidatePath("/[locale]/donate", "page");
}
