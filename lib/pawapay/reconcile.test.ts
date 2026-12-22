import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/invoices/service", () => ({ applyStarlinkDepositPayment: vi.fn() }));
vi.mock("@/lib/db/academy", () => ({ markEnrollmentFeePaid: vi.fn() }));
vi.mock("@/lib/db/referrals", () => ({ redeemReferralRewardForDeposit: vi.fn() }));
vi.mock("@/lib/receipts/generate", () => ({ generateReceiptForDeposit: vi.fn() }));
vi.mock("@/lib/academy/registration", () => ({ activateAcademyApplicationFromPayment: vi.fn() }));
vi.mock("@/lib/db/academy-applications", () => ({
  getAcademyApplicationById: vi.fn(),
  setAcademyApplicationStatus: vi.fn(),
}));

vi.mock("@/lib/db/donations", () => ({ getDonationById: vi.fn(), setDonationStatus: vi.fn() }));
vi.mock("@/lib/donations/complete", () => ({ completeDonationFromPayment: vi.fn() }));

const { getDonationById, setDonationStatus } = await import("@/lib/db/donations");
const { completeDonationFromPayment } = await import("@/lib/donations/complete");
const { applyStarlinkDepositPayment } = await import("@/lib/invoices/service");
const { markEnrollmentFeePaid } = await import("@/lib/db/academy");
const { redeemReferralRewardForDeposit } = await import("@/lib/db/referrals");
const { generateReceiptForDeposit } = await import("@/lib/receipts/generate");
const { activateAcademyApplicationFromPayment } = await import("@/lib/academy/registration");
const { getAcademyApplicationById, setAcademyApplicationStatus } = await import("@/lib/db/academy-applications");
const { applyDepositOutcome } = await import("./reconcile");
import type { DepositTransaction } from "./reconcile";

function makeTransaction(overrides: Partial<DepositTransaction> = {}): DepositTransaction {
  return {
    id: "tx-1",
    pawapayId: "pp-1",
    referenceType: "starlink_subscription",
    referenceId: "site-1",
    amount: "15.00",
    currency: "USD",
    ...overrides,
  };
}

const { reportProblem } = await import("@/lib/problems/report");

describe("applyDepositOutcome", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("marks the starlink site as paid and generates a receipt on a COMPLETED starlink_subscription deposit", async () => {
    const tx = makeTransaction();
    await applyDepositOutcome(tx, "COMPLETED");
    expect(applyStarlinkDepositPayment).toHaveBeenCalledWith(tx);
    expect(generateReceiptForDeposit).toHaveBeenCalledWith(tx);
  });

  it("marks the course paid and uses up a reserved referral discount on a COMPLETED academy_fee deposit", async () => {
    await applyDepositOutcome(makeTransaction({ referenceType: "academy_fee", referenceId: "enr-1" }), "COMPLETED");
    expect(markEnrollmentFeePaid).toHaveBeenCalledWith("enr-1");
    expect(redeemReferralRewardForDeposit).toHaveBeenCalledWith("pp-1", "enr-1");
  });

  it("never uses up a referral discount for a FAILED academy_fee deposit", async () => {
    await applyDepositOutcome(makeTransaction({ referenceType: "academy_fee", referenceId: "enr-1" }), "FAILED");
    expect(redeemReferralRewardForDeposit).not.toHaveBeenCalled();
  });

  it("does nothing for a FAILED deposit", async () => {
    await applyDepositOutcome(makeTransaction(), "FAILED");
    expect(applyStarlinkDepositPayment).not.toHaveBeenCalled();
    expect(generateReceiptForDeposit).not.toHaveBeenCalled();
  });

  it("does nothing when referenceType is missing", async () => {
    await applyDepositOutcome(makeTransaction({ referenceType: null }), "COMPLETED");
    expect(applyStarlinkDepositPayment).not.toHaveBeenCalled();
    expect(generateReceiptForDeposit).not.toHaveBeenCalled();
  });

  it("does nothing when referenceId is missing", async () => {
    await applyDepositOutcome(makeTransaction({ referenceId: null }), "COMPLETED");
    expect(applyStarlinkDepositPayment).not.toHaveBeenCalled();
    expect(generateReceiptForDeposit).not.toHaveBeenCalled();
  });

  it("marks the enrollment fee as paid and generates a receipt on a COMPLETED academy_fee deposit", async () => {
    const tx = makeTransaction({ referenceType: "academy_fee", referenceId: "enrollment-1" });
    await applyDepositOutcome(tx, "COMPLETED");
    expect(markEnrollmentFeePaid).toHaveBeenCalledWith("enrollment-1");
    expect(applyStarlinkDepositPayment).not.toHaveBeenCalled();
    expect(generateReceiptForDeposit).toHaveBeenCalledWith(tx);
  });

  it("does not mark the enrollment fee paid for a FAILED academy_fee deposit", async () => {
    await applyDepositOutcome(makeTransaction({ referenceType: "academy_fee", referenceId: "enrollment-1" }), "FAILED");
    expect(markEnrollmentFeePaid).not.toHaveBeenCalled();
    expect(generateReceiptForDeposit).not.toHaveBeenCalled();
  });

  it("still marks the deposit's domain effect even if receipt generation throws", async () => {
    vi.mocked(generateReceiptForDeposit).mockRejectedValueOnce(new Error("blob upload failed"));
    await expect(applyDepositOutcome(makeTransaction(), "COMPLETED")).resolves.toBeUndefined();
    expect(applyStarlinkDepositPayment).toHaveBeenCalledWith(expect.objectContaining({ referenceId: "site-1" }));
  });

  it("alerts the team when a completed payment can't be applied, and still fails so pawaPay retries", async () => {
    vi.mocked(markEnrollmentFeePaid).mockRejectedValueOnce(new Error("db down"));
    const tx = { id: "t1", pawapayId: "d-9", referenceType: "academy_fee" as const, referenceId: "e1", amount: "20.00", currency: "USD" };
    await expect(applyDepositOutcome(tx, "COMPLETED")).rejects.toThrow("db down");
    expect(reportProblem).toHaveBeenCalledWith(
      expect.objectContaining({ key: "payment.not_applied:d-9", severity: "urgent", link: "/admin/academy/students" })
    );
  });

  it("activates the application and generates a receipt on a COMPLETED academy_registration deposit", async () => {
    const tx = makeTransaction({ referenceType: "academy_registration", referenceId: "app-1", amount: "5.00" });
    await applyDepositOutcome(tx, "COMPLETED");
    expect(activateAcademyApplicationFromPayment).toHaveBeenCalledWith("app-1", tx);
    expect(generateReceiptForDeposit).toHaveBeenCalledWith(tx);
  });

  it("marks a still-pending registration as payment_failed on a FAILED deposit", async () => {
    vi.mocked(getAcademyApplicationById).mockResolvedValueOnce({ id: "app-1", status: "pending_payment" } as never);
    await applyDepositOutcome(makeTransaction({ referenceType: "academy_registration", referenceId: "app-1" }), "FAILED");
    expect(setAcademyApplicationStatus).toHaveBeenCalledWith("app-1", "payment_failed");
    expect(activateAcademyApplicationFromPayment).not.toHaveBeenCalled();
    expect(generateReceiptForDeposit).not.toHaveBeenCalled();
  });

  it("leaves an already-completed registration alone on a late FAILED deposit", async () => {
    vi.mocked(getAcademyApplicationById).mockResolvedValueOnce({ id: "app-1", status: "completed" } as never);
    await applyDepositOutcome(makeTransaction({ referenceType: "academy_registration", referenceId: "app-1" }), "FAILED");
    expect(setAcademyApplicationStatus).not.toHaveBeenCalled();
  });

  it("thanks the donor on a COMPLETED donation deposit, without issuing a receipt", async () => {
    const tx = makeTransaction({ referenceType: "donation", referenceId: "don-1", amount: "25.00" });
    await applyDepositOutcome(tx, "COMPLETED");
    expect(completeDonationFromPayment).toHaveBeenCalledWith(tx);
    expect(generateReceiptForDeposit).not.toHaveBeenCalled();
  });

  it("marks a still-pending donation as payment_failed on a FAILED deposit", async () => {
    vi.mocked(getDonationById).mockResolvedValueOnce({ id: "don-1", status: "pending_payment" } as never);
    await applyDepositOutcome(makeTransaction({ referenceType: "donation", referenceId: "don-1" }), "FAILED");
    expect(setDonationStatus).toHaveBeenCalledWith("don-1", "payment_failed");
    expect(completeDonationFromPayment).not.toHaveBeenCalled();
  });

  it("leaves a completed donation alone on a late FAILED deposit", async () => {
    vi.mocked(getDonationById).mockResolvedValueOnce({ id: "don-1", status: "completed" } as never);
    await applyDepositOutcome(makeTransaction({ referenceType: "donation", referenceId: "don-1" }), "FAILED");
    expect(setDonationStatus).not.toHaveBeenCalled();
  });
});
