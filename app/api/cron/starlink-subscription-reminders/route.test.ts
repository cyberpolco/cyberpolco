import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/db/starlink", () => ({ getStarlinkClients: vi.fn() }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));
vi.mock("@/lib/email/templates", () => ({
  renderBilingualTemplate: vi.fn(async (_k: string, vars: Record<string, string>) => ({ subject: "s", html: vars.expiryDate })),
}));

const { getStarlinkClients } = await import("@/lib/db/starlink");
const { sendEmail } = await import("@/lib/email");
const { GET } = await import("./route");

const site = (id: string, extra: object) => ({ id, siteName: id, billingPeriodStart: null, subscriptionStartDate: null, ...extra });
const request = () => new NextRequest("https://x.test/api/cron", { headers: { authorization: "Bearer secret" } });

describe("Starlink renewal reminders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("CRON_SECRET", "secret");
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-11T08:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("reminds kits whose next billing period starts in 7 days, and only those", async () => {
    vi.mocked(getStarlinkClients).mockResolvedValue([
      {
        name: "OCC",
        email: "occ@example.com",
        sites: [
          site("due", { billingPeriodStart: "2027-01-18" }),
          site("paid-ahead", { billingPeriodStart: "2027-02-18" }),
          site("overdue", { billingPeriodStart: "2027-01-05" }),
          site("never-started", {}),
        ],
      },
    ] as never);
    const res = await GET(request());
    expect(await res.json()).toEqual({ ok: true, sent: 1, failed: 0 });
    expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({ to: "occ@example.com", html: "18-01-2027" }));
  });

  it("still reminds kits without a billing period on the old 30-day cycle", async () => {
    vi.mocked(getStarlinkClients).mockResolvedValue([
      { name: "A", email: "a@example.com", sites: [site("legacy", { subscriptionStartDate: "2026-12-19T08:00:00.000Z" })] },
    ] as never);
    const res = await GET(request());
    expect((await res.json()).sent).toBe(1);
  });

  it("rejects calls without the cron secret", async () => {
    const res = await GET(new NextRequest("https://x.test/api/cron"));
    expect(res.status).toBe(401);
  });
});
