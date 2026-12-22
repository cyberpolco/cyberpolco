import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/problems", () => ({
  getOpenProblems: vi.fn(),
  getUnreportedProblems: vi.fn(),
  resolveProblems: vi.fn(),
  setProblemsEmailedAt: vi.fn(),
  deleteOldResolvedProblems: vi.fn(),
}));
vi.mock("@/lib/db/payments", async (original) => ({
  ...(await original<typeof import("@/lib/db/payments")>()),
  getAllPawaPayTransactions: vi.fn(),
}));
vi.mock("@/lib/pawapay/client", () => ({ checkDepositStatus: vi.fn() }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));

const { sendProblemDigest, isStuckDeposit } = await import("./digest");
const db = await import("@/lib/db/problems");
const { getAllPawaPayTransactions } = await import("@/lib/db/payments");
const { checkDepositStatus } = await import("@/lib/pawapay/client");
const { sendEmail } = await import("@/lib/email");
const { reportProblem } = await import("./report");

const now = new Date("2027-01-10T10:00:00.000Z");
const tx = { type: "deposit", status: "PENDING", createdAt: "2027-01-10T07:00:00.000Z", pawapayId: "d1", amount: "70.00", currency: "USD", referenceType: "starlink_subscription" };
const problem = { id: "p1", key: "k", title: "T", details: "D", link: "/admin/users", count: 2, lastAt: now.toISOString() };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(db.getOpenProblems).mockResolvedValue([]);
  vi.mocked(db.getUnreportedProblems).mockResolvedValue([]);
  vi.mocked(db.deleteOldResolvedProblems).mockResolvedValue(0);
  vi.mocked(getAllPawaPayTransactions).mockResolvedValue([]);
});

describe("isStuckDeposit", () => {
  it("only counts unsettled deposits older than two hours", () => {
    expect(isStuckDeposit(tx as never, now)).toBe(true);
    expect(isStuckDeposit({ ...tx, createdAt: "2027-01-10T08:30:00.000Z" } as never, now)).toBe(false);
    expect(isStuckDeposit({ ...tx, status: "COMPLETED" } as never, now)).toBe(false);
  });
});

describe("sendProblemDigest", () => {
  it("sends nothing when there's nothing to report", async () => {
    expect(await sendProblemDigest(now)).toEqual({ reported: 0, deleted: 0 });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("emails what's waiting, then marks it as emailed", async () => {
    vi.mocked(db.getUnreportedProblems).mockResolvedValue([problem] as never);
    await sendProblemDigest(now);
    expect(vi.mocked(sendEmail).mock.calls[0][0].html).toContain("happened 2 times");
    expect(db.setProblemsEmailedAt).toHaveBeenCalledWith(["p1"], now.toISOString());
  });

  it("keeps problems waiting when the summary email fails", async () => {
    vi.mocked(db.getUnreportedProblems).mockResolvedValue([problem] as never);
    vi.mocked(sendEmail).mockRejectedValue(new Error("down"));
    await expect(sendProblemDigest(now)).rejects.toThrow("down");
    expect(db.setProblemsEmailedAt).not.toHaveBeenCalled();
  });

  it("reports a newly stuck payment with what pawaPay says about it", async () => {
    vi.mocked(getAllPawaPayTransactions).mockResolvedValue([tx] as never);
    vi.mocked(checkDepositStatus).mockResolvedValue({ found: true, deposit: { status: "COMPLETED" } } as never);
    await sendProblemDigest(now);
    expect(reportProblem).toHaveBeenCalledWith(
      expect.objectContaining({ key: "payment.stuck:d1", severity: "daily", details: expect.stringContaining("PAID") })
    );
  });

  it("doesn't repeat a stuck payment already reported, and closes ones settled since", async () => {
    vi.mocked(getAllPawaPayTransactions).mockResolvedValue([tx] as never);
    vi.mocked(db.getOpenProblems).mockResolvedValue([
      { id: "a", key: "payment.stuck:d1" },
      { id: "b", key: "payment.stuck:settled" },
      { id: "c", key: "pawapay.unreachable" },
    ] as never);
    await sendProblemDigest(now);
    expect(reportProblem).not.toHaveBeenCalled();
    expect(db.resolveProblems).toHaveBeenCalledWith(["b"], null, now);
  });
});
