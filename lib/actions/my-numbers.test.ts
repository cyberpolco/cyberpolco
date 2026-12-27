import { beforeEach, describe, expect, it, vi } from "vitest";
import { PORTAL_MESSAGES } from "@/lib/i18n/portal-messages";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/rbac", () => ({ getSession: vi.fn(async () => ({ userId: "u1", role: "viewer" })), leaveEndedSession: vi.fn() }));
vi.mock("@/lib/db/phone-consents", () => ({ getPhoneConsent: vi.fn(), setPhoneConsent: vi.fn() }));
vi.mock("@/lib/db/users", () => ({ saveOwnNumbers: vi.fn() }));
vi.mock("@/lib/i18n/portal", () => ({ getPortalI18n: vi.fn(async () => ({ locale: "en", t: PORTAL_MESSAGES.en })) }));
vi.mock("@/lib/messaging/my-phone", () => ({ myNumbers: vi.fn() }));
vi.mock("@/lib/messaging/notify", () => ({ notifyByPhone: vi.fn() }));
vi.mock("@/lib/messaging/text-message", () => ({ isOnWhatsapp: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: vi.fn(async () => ({ success: true })) }));

const { getPhoneConsent, setPhoneConsent } = await import("@/lib/db/phone-consents");
const { saveOwnNumbers } = await import("@/lib/db/users");
const { myNumbers } = await import("@/lib/messaging/my-phone");
const { notifyByPhone } = await import("@/lib/messaging/notify");
const { isOnWhatsapp } = await import("@/lib/messaging/text-message");
const { saveMyNumbersAction } = await import("./my-numbers");

const MAIN = "+243991234567";
const NEW = "+264812314352";
const none = { momoPhone: null, smsPhone: null, whatsappPhone: null };

function save(values: Record<string, string>) {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return saveMyNumbersAction(null, data);
}
function consents(byPhone: Record<string, "on" | "off" | "invited">) {
  vi.mocked(getPhoneConsent).mockImplementation(async (phone) =>
    byPhone[phone] ? { phone, status: byPhone[phone], locale: "fr", source: "portal", updatedAt: "" } : undefined
  );
}

describe("saveMyNumbersAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    consents({});
    vi.mocked(isOnWhatsapp).mockResolvedValue(true);
    vi.mocked(myNumbers).mockResolvedValue({
      audience: "client",
      main: MAIN,
      own: none,
      numbers: { momo: MAIN, sms: MAIN, whatsapp: MAIN },
    });
  });

  it("saves the signed-in person's numbers, without turning WhatsApp on by itself", async () => {
    expect(await save({ momoPhone: "+243 82 811 77 10", whatsappPhone: NEW })).toMatchObject({ ok: true });
    expect(saveOwnNumbers).toHaveBeenCalledWith("u1", { momoPhone: "+243828117710", smsPhone: null, whatsappPhone: NEW });
    expect(setPhoneConsent).not.toHaveBeenCalled();
    expect(notifyByPhone).not.toHaveBeenCalled();
  });

  it("refuses a wrong number and one that isn't on WhatsApp, but not when that can't be checked", async () => {
    expect(await save({ smsPhone: "0991234567" })).toMatchObject({ ok: false });
    vi.mocked(isOnWhatsapp).mockResolvedValueOnce(false);
    expect(await save({ whatsappPhone: NEW })).toMatchObject({ ok: false });
    expect(saveOwnNumbers).not.toHaveBeenCalled();
    vi.mocked(isOnWhatsapp).mockResolvedValueOnce(undefined);
    expect(await save({ whatsappPhone: NEW })).toMatchObject({ ok: true });
  });

  it("keeps WhatsApp on at the new number, unless that number said STOP", async () => {
    consents({ [MAIN]: "on" });
    await save({ whatsappPhone: NEW });
    expect(setPhoneConsent).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ phone: NEW, status: "on" }));
    expect(notifyByPhone).toHaveBeenCalledTimes(1);

    consents({ [MAIN]: "on", [NEW]: "off" });
    await save({ whatsappPhone: NEW });
    expect(setPhoneConsent).toHaveBeenCalledTimes(1);
  });
});
