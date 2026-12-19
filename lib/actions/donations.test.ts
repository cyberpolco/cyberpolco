import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ headers: vi.fn(async () => new Headers()) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: vi.fn(async () => ({ success: true })), getClientIp: () => "1.2.3.4" }));
vi.mock("@/lib/turnstile", () => ({ verifyTurnstileToken: vi.fn(async () => true) }));
vi.mock("@/lib/auth/rbac", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/db/donations", () => ({
  createDonation: vi.fn(),
  getDonationById: vi.fn(),
  getDonationByToken: vi.fn(),
  setDonationHiddenByStaff: vi.fn(),
  setDonationStatus: vi.fn(),
}));
vi.mock("@/lib/db/payments", () => ({ getPawaPayTransactionsForReference: vi.fn(async () => []), IN_PROGRESS_STATUSES: new Set(["PENDING"]) }));
vi.mock("@/lib/pawapay/deposit", () => ({ startMobileMoneyDeposit: vi.fn(), refreshDepositStatus: vi.fn() }));

const { createDonation, setDonationStatus } = await import("@/lib/db/donations");
const { startMobileMoneyDeposit } = await import("@/lib/pawapay/deposit");
const { verifyTurnstileToken } = await import("@/lib/turnstile");
const { submitDonationAction } = await import("./donations");

function form(overrides: Record<string, string> = {}) {
  const fd = new FormData();
  const values = {
    amount: "25",
    firstName: "Ada",
    lastName: "Mbuyi",
    email: "Ada@Example.com",
    phone: "+243828117710",
    message: "Bravo",
    showOnWall: "on",
    locale: "en",
    turnstileToken: "tok",
    website: "",
    ...overrides,
  };
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

describe("submitDonationAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(startMobileMoneyDeposit).mockResolvedValue({ ok: true, depositId: "dep-1" });
  });

  it("records the donation and sends a mobile money request for the right amount", async () => {
    const result = await submitDonationAction(form());
    expect(result.ok).toBe(true);
    expect(createDonation).toHaveBeenCalledWith(
      expect.objectContaining({ amountCents: 2500, email: "ada@example.com", showOnWall: true, status: "pending_payment", message: "Bravo" })
    );
    expect(startMobileMoneyDeposit).toHaveBeenCalledWith(
      expect.objectContaining({ amountCents: 2500, referenceType: "donation", customerMessage: "Cyber PolCo donation" })
    );
  });

  it.each(["0.5", "100000.01", "12.345", "abc"])("rejects the amount %s", async (amount) => {
    const result = await submitDonationAction(form({ amount }));
    expect(result.ok).toBe(false);
    expect(createDonation).not.toHaveBeenCalled();
  });

  it("accepts $1 and large gifts such as $5,000", async () => {
    expect((await submitDonationAction(form({ amount: "1" }))).ok).toBe(true);
    expect((await submitDonationAction(form({ amount: "5000" }))).ok).toBe(true);
  });

  it("keeps the donor anonymous unless they opted in", async () => {
    const fd = form();
    fd.delete("showOnWall");
    await submitDonationAction(fd);
    expect(createDonation).toHaveBeenCalledWith(expect.objectContaining({ showOnWall: false }));
  });

  it("pretends success to bots that fill the honeypot", async () => {
    const result = await submitDonationAction(form({ website: "spam" }));
    expect(result.ok).toBe(true);
    expect(createDonation).not.toHaveBeenCalled();
  });

  it("refuses a failed CAPTCHA", async () => {
    vi.mocked(verifyTurnstileToken).mockResolvedValueOnce(false);
    expect(await submitDonationAction(form())).toEqual({ ok: false, error: "captcha" });
  });

  it("keeps the donation and reports the reason when the payment can't start", async () => {
    vi.mocked(startMobileMoneyDeposit).mockResolvedValue({ ok: false, reason: "phone_not_drc" });
    const result = await submitDonationAction(form());
    expect(result).toEqual(expect.objectContaining({ ok: true, paymentError: "phone_not_drc" }));
    expect(setDonationStatus).toHaveBeenCalledWith(expect.any(String), "payment_failed");
  });
});
