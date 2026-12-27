import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/settings", () => ({ getSettings: vi.fn() }));
vi.mock("@/lib/db/phone-consents", () => ({ getPhoneConsent: vi.fn() }));
vi.mock("@/lib/db/phone-messages", () => ({ createPhoneMessage: vi.fn(), settlePhoneMessage: vi.fn(), markSentBySms: vi.fn(), markSmsFailed: vi.fn() }));
vi.mock("@/lib/db/users", () => ({ getOwnNumbers: vi.fn() }));
vi.mock("@/lib/db/templates", () => ({ getTemplateRow: vi.fn(async () => undefined) }));
vi.mock("./text-message", async (original) => ({
  toPlainText: (await original<typeof import("./text-message")>()).toPlainText,
  whatsappConfigured: vi.fn(() => true),
  smsConfigured: vi.fn(() => true),
  queueWhatsapp: vi.fn(),
  sendSms: vi.fn(),
}));

const { getSettings } = await import("@/lib/db/settings");
const { getPhoneConsent } = await import("@/lib/db/phone-consents");
const { getOwnNumbers } = await import("@/lib/db/users");
const { createPhoneMessage, settlePhoneMessage, markSentBySms, markSmsFailed } = await import("@/lib/db/phone-messages");
const { queueWhatsapp, sendSms, smsConfigured, whatsappConfigured } = await import("./text-message");
const { reportProblem } = await import("@/lib/problems/report");
const { notifyByPhone, phoneMessageFailed, smsNotDelivered } = await import("./notify");

const PHONE = "+243991234567";
const due = {
  phone: "+243 99 123 45 67",
  template: "starlink_due_today_text",
  dedupeKey: "due:s1:2027-01-18",
  urgent: true,
  vars: (locale: string) => ({ siteName: "HQ", amount: locale === "fr" ? "70 $" : "$70", payUrl: "https://x.test" }),
} as const;

const consent = (status: "on" | "off" | "invited", locale: "fr" | "en" = "fr") =>
  vi.mocked(getPhoneConsent).mockResolvedValue({ phone: PHONE, status, locale, source: "portal", updatedAt: "" });
const mode = (whatsappMode: "off" | "staff" | "all") => vi.mocked(getSettings).mockResolvedValue({ whatsappMode } as never);

beforeEach(() => {
  vi.clearAllMocks();
  mode("all");
  consent("on");
  vi.mocked(whatsappConfigured).mockReturnValue(true);
  vi.mocked(smsConfigured).mockReturnValue(true);
  vi.mocked(createPhoneMessage).mockImplementation(async (m) => ({ ...m, id: "m1" }) as never);
  vi.mocked(settlePhoneMessage).mockResolvedValue({ id: "m1", phone: PHONE, body: "text", urgent: true } as never);
  vi.mocked(queueWhatsapp).mockResolvedValue({ result: "queued" });
  vi.mocked(sendSms).mockResolvedValue({ smsId: "ATXid_1" });
});

describe("notifyByPhone", () => {
  it("writes to people who agreed, in their language, with how to stop", async () => {
    consent("on", "en");
    await notifyByPhone(due);
    const sent = vi.mocked(queueWhatsapp).mock.calls[0][0];
    expect(sent.to).toBe(PHONE);
    expect(sent.body).toContain("$70");
    expect(sent.body).toContain("Reply STOP");
    expect(sendSms).not.toHaveBeenCalled();
  });

  it("sends nothing, SMS included, to people who never answered or said no", async () => {
    vi.mocked(getPhoneConsent).mockResolvedValueOnce(undefined);
    await notifyByPhone(due);
    for (const status of ["invited", "off"] as const) {
      consent(status);
      await notifyByPhone(due);
    }
    expect(createPhoneMessage).not.toHaveBeenCalled();
    expect(sendSms).not.toHaveBeenCalled();
  });

  it("lets a donor agree to one message, unless that number said STOP", async () => {
    vi.mocked(getPhoneConsent).mockResolvedValueOnce(undefined);
    await notifyByPhone({ ...due, agreedOnceIn: "fr" });
    expect(queueWhatsapp).toHaveBeenCalledTimes(1);
    consent("off");
    await notifyByPhone({ ...due, agreedOnceIn: "fr" });
    expect(queueWhatsapp).toHaveBeenCalledTimes(1);
  });

  it("reaches only staff in staff mode, and nobody when paused or not set up", async () => {
    mode("staff");
    await notifyByPhone(due);
    expect(queueWhatsapp).not.toHaveBeenCalled();
    await notifyByPhone({ ...due, audience: "staff" });
    expect(queueWhatsapp).toHaveBeenCalledTimes(1);

    mode("off");
    await notifyByPhone({ ...due, audience: "staff" });
    mode("all");
    vi.mocked(whatsappConfigured).mockReturnValue(false);
    await notifyByPhone(due);
    expect(queueWhatsapp).toHaveBeenCalledTimes(1);
  });

  it("uses the numbers they set in their account, and saves where the SMS backup goes", async () => {
    vi.mocked(getOwnNumbers).mockResolvedValueOnce({
      momoPhone: "+243990000001",
      smsPhone: "+243990000002",
      whatsappPhone: "+264812314352",
    });
    await notifyByPhone({ ...due, owner: { starlinkClientId: "c1" } });
    expect(getPhoneConsent).toHaveBeenCalledWith("+264812314352");
    expect(vi.mocked(queueWhatsapp).mock.calls[0][0].to).toBe("+264812314352");
    expect(vi.mocked(createPhoneMessage).mock.calls[0][0].smsPhone).toBe("+243990000002");
  });

  it("sends the same event once", async () => {
    vi.mocked(createPhoneMessage).mockResolvedValue(undefined);
    await notifyByPhone(due);
    expect(queueWhatsapp).not.toHaveBeenCalled();
  });

  it("goes by SMS when the service is down, but waits when it only didn't answer in time", async () => {
    vi.mocked(queueWhatsapp).mockResolvedValueOnce({ result: "unknown" });
    await notifyByPhone(due);
    expect(sendSms).not.toHaveBeenCalled();
    vi.mocked(queueWhatsapp).mockResolvedValueOnce({ result: "refused", reason: "gateway_unreachable" });
    await notifyByPhone(due);
    expect(sendSms).toHaveBeenCalledTimes(1);
  });

  it("never throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getSettings).mockRejectedValue(new Error("database down"));
    await expect(notifyByPhone(due)).resolves.toBeUndefined();
  });
});

describe("phoneMessageFailed", () => {
  it("sends one SMS however often the failure is reported", async () => {
    await phoneMessageFailed("m1", "not_on_whatsapp");
    vi.mocked(settlePhoneMessage).mockResolvedValue(undefined);
    await phoneMessageFailed("m1", "not_on_whatsapp");
    expect(sendSms).toHaveBeenCalledExactlyOnceWith({ to: PHONE, body: "text" });
    expect(markSentBySms).toHaveBeenCalledExactlyOnceWith("m1", "ATXid_1");
    expect(reportProblem).not.toHaveBeenCalled();
  });

  it("sends the SMS to their SMS number", async () => {
    vi.mocked(settlePhoneMessage).mockResolvedValue({ id: "m1", phone: PHONE, smsPhone: "+243990000002", body: "text", urgent: true } as never);
    await phoneMessageFailed("m1", "expired");
    expect(sendSms).toHaveBeenCalledExactlyOnceWith({ to: "+243990000002", body: "text" });
  });

  it("never sends an SMS for messages that aren't urgent", async () => {
    vi.mocked(settlePhoneMessage).mockResolvedValue({ id: "m1", urgent: false } as never);
    await phoneMessageFailed("m1", "expired");
    expect(sendSms).not.toHaveBeenCalled();
    expect(reportProblem).not.toHaveBeenCalled();
  });

  it("sends no SMS to a number that opted out", async () => {
    consent("off");
    await phoneMessageFailed("m1", "expired");
    expect(sendSms).not.toHaveBeenCalled();
    expect(reportProblem).not.toHaveBeenCalled();
  });

  it("tells the team once when the network didn't deliver the SMS", async () => {
    vi.mocked(markSmsFailed).mockResolvedValueOnce("m1").mockResolvedValue(undefined);
    await smsNotDelivered("ATXid_1");
    await smsNotDelivered("ATXid_1");
    expect(reportProblem).toHaveBeenCalledTimes(1);
  });

  it("tells the team when an urgent message reached nobody", async () => {
    vi.mocked(sendSms).mockResolvedValueOnce(undefined);
    await phoneMessageFailed("m1", "expired");
    await phoneMessageFailed("m1", "no_report", false);
    expect(sendSms).toHaveBeenCalledTimes(1);
    expect(reportProblem).toHaveBeenCalledTimes(2);
  });
});
