import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/db/phone-consents", () => ({ stopPhone: vi.fn() }));
vi.mock("@/lib/db/phone-messages", () => ({ settlePhoneMessage: vi.fn() }));
vi.mock("@/lib/messaging/notify", () => ({ canonicalPhone: (p: string) => p, phoneMessageFailed: vi.fn() }));

const { stopPhone } = await import("@/lib/db/phone-consents");
const { settlePhoneMessage } = await import("@/lib/db/phone-messages");
const { phoneMessageFailed } = await import("@/lib/messaging/notify");
const { signGatewayReport } = await import("@/lib/messaging/signature");
const { POST } = await import("./route");

function post(report: unknown, { secret = "s3cret", at = Date.now() } = {}) {
  const body = JSON.stringify(report);
  const headers = { "x-gateway-timestamp": String(at), "x-gateway-signature": signGatewayReport(String(at), body, secret) };
  return POST(new NextRequest("https://x.test/api/messaging/callback", { method: "POST", body, headers }));
}

describe("WhatsApp service reports", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("WHATSAPP_GATEWAY_SECRET", "s3cret");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("refuses a wrong signature, an old report, and everything without a secret", async () => {
    const failed = { type: "failed", id: "m1", reason: "expired" };
    expect((await post(failed, { secret: "guess" })).status).toBe(401);
    expect((await post(failed, { at: Date.now() - 6 * 60_000 })).status).toBe(401);
    vi.stubEnv("WHATSAPP_GATEWAY_SECRET", "");
    expect((await post(failed, { secret: "" })).status).toBe(401);
    expect(phoneMessageFailed).not.toHaveBeenCalled();
  });

  it("records what was sent and what failed", async () => {
    await post({ type: "sent", id: "m1" });
    expect(settlePhoneMessage).toHaveBeenCalledWith("m1", { status: "sent" });
    await post({ type: "failed", id: "m2", reason: "not_on_whatsapp" });
    expect(phoneMessageFailed).toHaveBeenCalledWith("m2", "not_on_whatsapp");
  });

  it("answers a STOP in their language, and stays silent in ordinary chats", async () => {
    vi.mocked(stopPhone).mockResolvedValueOnce("fr");
    expect((await (await post({ type: "stop", phone: "+243991234567" })).json()).reply).toMatch(/^C'est noté/);
    vi.mocked(stopPhone).mockResolvedValueOnce(undefined);
    expect((await (await post({ type: "stop", phone: "+243991234567" })).json()).reply).toBeNull();
  });

  it("refuses reports it doesn't know", async () => {
    expect((await post({ type: "other" })).status).toBe(400);
  });
});
