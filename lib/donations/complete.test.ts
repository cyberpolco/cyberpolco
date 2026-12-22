import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/donations", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/donations")>();
  return {
    wallName: actual.wallName,
    markDonationCompleted: vi.fn(),
    claimDonationThankYou: vi.fn(),
    getDonationById: vi.fn(),
  };
});
vi.mock("@/lib/email/templates", () => ({ renderTemplate: vi.fn() }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));
vi.mock("@/lib/messaging/text-message", () => ({
  textMessagingEnabled: vi.fn(() => false),
  sendTextMessage: vi.fn(),
  toPlainText: (s: string) => s,
}));

const { markDonationCompleted, claimDonationThankYou, getDonationById } = await import("@/lib/db/donations");
const { renderTemplate } = await import("@/lib/email/templates");
const { sendEmail } = await import("@/lib/email");
const { textMessagingEnabled, sendTextMessage } = await import("@/lib/messaging/text-message");
const { completeDonationFromPayment } = await import("./complete");

const tx = { id: "tx-1", pawapayId: "pp-1", referenceType: "donation" as const, referenceId: "don-1", amount: "25.00", currency: "USD" };

const donation = {
  id: "don-1",
  token: "tok",
  status: "completed",
  firstName: "Ada",
  lastName: "<b>Mbuyi</b>",
  email: "ada@example.com",
  phone: "+243828117710",
  amountCents: 2500,
  message: "Keep going <script>",
  showOnWall: true,
  hiddenByStaff: false,
  locale: "fr",
  createdAt: "2026-12-19T10:00:00.000Z",
  updatedAt: "2026-12-19T10:00:00.000Z",
  completedAt: "2026-12-19T10:01:00.000Z",
  thankedAt: null,
};

describe("completeDonationFromPayment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(claimDonationThankYou).mockResolvedValue(true);
    vi.mocked(getDonationById).mockResolvedValue(donation as never);
    vi.mocked(renderTemplate).mockImplementation(async (key) => ({ subject: `subject:${key}`, html: `<p>${key}</p>` }));
  });

  it("sends the co-founder's personal thank-you in the donor's language, with no receipt, and alerts the team", async () => {
    await completeDonationFromPayment(tx);

    expect(markDonationCompleted).toHaveBeenCalledWith("don-1");
    expect(renderTemplate).toHaveBeenCalledWith(
      "donation_thanks",
      "fr",
      { firstName: "Ada", amount: "$25.00", donateUrl: "https://www.cyberpolco.com/fr/donate" }
    );
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "ada@example.com",
        from: "Léon M. Atunakou — Cyber PolCo <lam@cyberpolco.com>",
      })
    );
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: ["info@cyberpolco.com", "cyberpolco@gmail.com"], replyTo: "ada@example.com" })
    );
  });

  it("escapes donor-supplied text in the team alert", async () => {
    await completeDonationFromPayment(tx);
    const vars = vi.mocked(renderTemplate).mock.calls.find(([key]) => key === "donation_notify_team")?.[2];
    expect(vars?.donorName).toBe("Ada &lt;b&gt;Mbuyi&lt;/b&gt;");
    expect(vars?.donorMessage).not.toContain("<script>");
  });

  it("sends nothing when another caller already thanked the donor", async () => {
    vi.mocked(claimDonationThankYou).mockResolvedValue(false);
    await completeDonationFromPayment(tx);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("never attaches a receipt to the donor's email", async () => {
    await completeDonationFromPayment(tx);
    const donorCall = vi.mocked(sendEmail).mock.calls.find(([arg]) => arg.to === "ada@example.com");
    expect(donorCall?.[0].attachments).toBeUndefined();
  });

  it("does not text the donor while SMS/WhatsApp is switched off", async () => {
    await completeDonationFromPayment(tx);
    expect(sendTextMessage).not.toHaveBeenCalled();
  });

  it("texts the donor once a messaging provider is configured", async () => {
    vi.mocked(textMessagingEnabled).mockReturnValue(true);
    vi.mocked(sendTextMessage).mockResolvedValue({ sent: true, channel: "whatsapp" });
    await completeDonationFromPayment(tx);
    expect(sendTextMessage).toHaveBeenCalledWith(expect.objectContaining({ to: "+243828117710", channel: "whatsapp" }));
  });
});
