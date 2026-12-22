import { beforeEach, describe, expect, it, vi } from "vitest";

vi.unmock("@/lib/problems/report");
vi.mock("@/lib/db/problems", () => ({ recordProblem: vi.fn(), claimProblemEmail: vi.fn(), setProblemsEmailedAt: vi.fn() }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));

const { reportProblem } = await import("./report");
const { recordProblem, claimProblemEmail, setProblemsEmailedAt } = await import("@/lib/db/problems");
const { sendEmail } = await import("@/lib/email");

const urgent = { key: "k", severity: "urgent" as const, title: "Broken", details: "<b>X</b>", link: "/admin/starlink" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(recordProblem).mockResolvedValue({ id: "p1" } as never);
  vi.mocked(claimProblemEmail).mockResolvedValue(true);
  vi.mocked(setProblemsEmailedAt).mockResolvedValue();
});

describe("reportProblem", () => {
  it("saves an urgent problem and emails info@ straight away, escaped, with a link", async () => {
    await reportProblem(urgent);
    expect(recordProblem).toHaveBeenCalledOnce();
    const email = vi.mocked(sendEmail).mock.calls[0][0];
    expect(email.to).toBe("info@cyberpolco.com");
    expect(email.subject).toBe("[Alert] Broken");
    expect(email.html).toContain("&lt;b&gt;X");
    expect(email.html).toContain("https://www.cyberpolco.com/admin/starlink");
  });

  it("stays quiet when the same problem was emailed within the hour", async () => {
    vi.mocked(claimProblemEmail).mockResolvedValue(false);
    await reportProblem(urgent);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("leaves a daily problem for the summary", async () => {
    await reportProblem({ ...urgent, severity: "daily" });
    expect(recordProblem).toHaveBeenCalledOnce();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("requeues for the summary, without throwing, when the alert email fails", async () => {
    vi.mocked(sendEmail).mockRejectedValue(new Error("down"));
    await expect(reportProblem(urgent)).resolves.toBeUndefined();
    expect(setProblemsEmailedAt).toHaveBeenCalledWith(["p1"], null);
  });

  it("still emails, once an hour, when the database is down", async () => {
    vi.mocked(recordProblem).mockRejectedValue(new Error("db down"));
    await reportProblem({ ...urgent, key: "db" });
    await reportProblem({ ...urgent, key: "db" });
    expect(sendEmail).toHaveBeenCalledOnce();
  });
});
