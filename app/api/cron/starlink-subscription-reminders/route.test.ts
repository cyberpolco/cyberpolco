import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/db/starlink", () => ({ getStarlinkClients: vi.fn() }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));
vi.mock("@/lib/invoices/service", () => ({ amountDueForKitCents: vi.fn(async () => 7000) }));
vi.mock("@/lib/messaging/notify", () => ({ notifyByPhone: vi.fn() }));
vi.mock("@/lib/db/templates", () => ({ getTemplateRow: vi.fn(async () => undefined) }));
vi.mock("@/lib/email/templates", async (original) => ({
  ...(await original<typeof import("@/lib/email/templates")>()),
  renderBilingualTemplate: vi.fn(async (_k: string, vars: Record<string, string>) => ({ subject: "s", html: vars.expiryDate })),
}));

const { getStarlinkClients } = await import("@/lib/db/starlink");
const { sendEmail } = await import("@/lib/email");
const { amountDueForKitCents } = await import("@/lib/invoices/service");
const { reportProblem } = await import("@/lib/problems/report");
const { notifyByPhone } = await import("@/lib/messaging/notify");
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

  const client = (sites: object[], extra: object = {}) =>
    vi.mocked(getStarlinkClients).mockResolvedValue([
      { clientId: "STK-1", name: "L'Hôtel <Mbuji>", email: "h@example.com", locale: "fr", sites, ...extra },
    ] as never);
  const run = async (day: string) => {
    vi.setSystemTime(new Date(`${day}T08:00:00Z`));
    return (await GET(request())).json();
  };

  it("emails on the renewal day and 3 days late, and on no other day in between", async () => {
    client([site("Bureau", { billingPeriodStart: "2027-01-18" })]);
    const sentOn: string[] = [];
    for (let d = 12; d <= 31; d++) if ((await run(`2027-01-${d}`)).sent) sentOn.push(`${d}`);
    expect(sentOn).toEqual(["18", "21"]);

    const [today, late] = vi.mocked(sendEmail).mock.calls.map(([e]) => e);
    expect(today.from).toContain("sales@cyberpolco.com");
    expect(today.subject).toBe("Votre abonnement Starlink se renouvelle aujourd'hui — Bureau");
    expect(today.html).toContain("18 janvier 2027");
    expect(today.html).toMatch(/70,00\s\$</);
    expect(today.html).toContain("&lt;Mbuji&gt;");
    expect(late.subject).toBe("Paiement en retard : votre abonnement Starlink — Bureau");
  });

  it("writes to English clients in English only", async () => {
    client([site("Bureau", { billingPeriodStart: "2027-01-18" })], { locale: "en" });
    await run("2027-01-18");
    const email = vi.mocked(sendEmail).mock.calls[0][0];
    expect(email.subject).toBe("Your Starlink subscription renews today — Bureau");
    expect(email.html).toContain("$70.00");
    expect(email.html).not.toContain("Bonjour");
  });

  it("sends phone reminders after the emails, urgent only once payment is due, even if an email fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    client([site("Bureau", { billingPeriodStart: "2027-01-18" })], { phone: "+243991234567" });
    await run("2027-01-11");
    vi.mocked(sendEmail).mockRejectedValueOnce(new Error("Resend is down"));
    await run("2027-01-18");
    const [before, today] = vi.mocked(notifyByPhone).mock.calls.map(([n]) => n);
    expect(before).toMatchObject({ template: "starlink_reminder_text", dedupeKey: "reminder:Bureau:2027-01-18" });
    expect(before.urgent).toBeUndefined();
    expect(today).toMatchObject({ template: "starlink_due_today_text", urgent: true, phone: "+243991234567" });
    expect(notifyByPhone).toHaveBeenCalledTimes(2);
  });

  it("leaves out suspended kits and kits without a billing period", async () => {
    client([
      site("cut-off", { billingPeriodStart: "2027-01-18", deploymentStatus: "suspended" }),
      site("legacy", { subscriptionStartDate: "2027-01-18T08:00:00.000Z" }),
    ]);
    expect((await run("2027-01-18")).sent).toBe(0);
    expect((await run("2027-01-21")).sent).toBe(0);
  });

  it("tells the team instead of emailing a kit that has no price", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(amountDueForKitCents).mockResolvedValueOnce(0);
    client([site("Bureau", { billingPeriodStart: "2027-01-18" })]);
    expect(await run("2027-01-18")).toEqual({ ok: true, sent: 0, failed: 1 });
    expect(sendEmail).not.toHaveBeenCalled();
    expect(reportProblem).toHaveBeenCalledOnce();
  });

  it("rejects calls without the cron secret", async () => {
    const res = await GET(new NextRequest("https://x.test/api/cron"));
    expect(res.status).toBe(401);
  });
});
