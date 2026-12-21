import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@vercel/blob", () => ({ put: vi.fn(async (path: string) => ({ url: `https://blob.test/${path}` })) }));
vi.mock("@/lib/db/starlink", () => ({
  getStarlinkClientById: vi.fn(),
  getStarlinkClientBySiteId: vi.fn(),
  saveStarlinkClient: vi.fn(),
}));
vi.mock("@/lib/db/starlink-invoices", () => ({
  claimInvoicePaid: vi.fn(),
  getInvoiceByPawapayTransactionId: vi.fn(),
  getOpenSubscriptionInvoice: vi.fn(),
  insertInvoice: vi.fn(async (row: unknown) => row),
  nextInvoiceNumber: vi.fn(async () => "INV-CPC-SL-26000"),
  updateInvoice: vi.fn(async (id: string, patch: object) => ({ ...lastInserted, id, ...patch })),
}));
vi.mock("@/lib/db/settings", () => ({ getSettings: vi.fn(async () => ({ starlinkPricing: { residential: 7000, business: 11000, roam: 9000, "250gb": 5000 } })) }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));
vi.mock("@/lib/email/templates", () => ({ renderTemplate: vi.fn() }));

let lastInserted: Record<string, unknown> = {};
const db = await import("@/lib/db/starlink");
const inv = await import("@/lib/db/starlink-invoices");
const { applyStarlinkDepositPayment } = await import("./service");

const site = {
  id: "site-1",
  siteName: "Bureau",
  subscriptionType: "residential",
  billingPeriodStart: "2027-01-18",
  monthlyPriceCents: 9000,
  paymentStatus: "pending",
};
const client = { id: "client-1", name: "OCC", email: "occ@example.com", phone: "+243", address: "", locale: "fr", sites: [site] };
const tx = { id: "tx-1", pawapayId: "pp-1", referenceId: "site-1", amount: "90.00", currency: "USD" };

describe("applyStarlinkDepositPayment", () => {
  beforeEach(() => {
    vi.stubEnv("PRIVATE_BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_ABC123_secret");
    vi.clearAllMocks();
    vi.mocked(inv.insertInvoice).mockImplementation(async (row) => {
      lastInserted = row as Record<string, unknown>;
      return row as never;
    });
    vi.mocked(db.getStarlinkClientById).mockResolvedValue(client as never);
    vi.mocked(db.getStarlinkClientBySiteId).mockResolvedValue(client as never);
  });

  it("does nothing for a deposit that already settled an invoice", async () => {
    vi.mocked(inv.getInvoiceByPawapayTransactionId).mockResolvedValue({ id: "x" } as never);
    await applyStarlinkDepositPayment(tx);
    expect(inv.insertInvoice).not.toHaveBeenCalled();
    expect(inv.claimInvoicePaid).not.toHaveBeenCalled();
    expect(db.saveStarlinkClient).not.toHaveBeenCalled();
  });

  it("with no open invoice, records a paid invoice for the kit's next period and moves the period on", async () => {
    vi.mocked(inv.getInvoiceByPawapayTransactionId).mockResolvedValue(undefined);
    vi.mocked(inv.getOpenSubscriptionInvoice).mockResolvedValue(undefined);
    await applyStarlinkDepositPayment(tx);
    expect(inv.insertInvoice).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "paid",
        pawapayTransactionId: "tx-1",
        periodStart: "2027-01-18",
        periodEnd: "2027-02-17",
        totalCents: 9000,
      })
    );
    const saved = vi.mocked(db.saveStarlinkClient).mock.calls[0][0];
    expect(saved.sites[0]).toMatchObject({ billingPeriodStart: "2027-02-18", paymentStatus: "paid" });
  });

  it("settles the open invoice when the amount matches", async () => {
    vi.mocked(inv.getInvoiceByPawapayTransactionId).mockResolvedValue(undefined);
    vi.mocked(inv.getOpenSubscriptionInvoice).mockResolvedValue({ id: "inv-1", totalCents: 9000 } as never);
    vi.mocked(inv.claimInvoicePaid).mockResolvedValue(undefined); // lost the race: already paid
    await applyStarlinkDepositPayment(tx);
    expect(inv.claimInvoicePaid).toHaveBeenCalledWith("inv-1", expect.objectContaining({ pawapayTransactionId: "tx-1" }));
    expect(inv.insertInvoice).not.toHaveBeenCalled();
    expect(db.saveStarlinkClient).not.toHaveBeenCalled();
  });
});
