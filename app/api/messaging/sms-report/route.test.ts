import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/db/phone-consents", () => ({ stopPhone: vi.fn() }));
vi.mock("@/lib/db/phone-messages", () => ({ markSmsDelivered: vi.fn() }));
vi.mock("@/lib/messaging/notify", () => ({ smsNotDelivered: vi.fn() }));

const { stopPhone } = await import("@/lib/db/phone-consents");
const { markSmsDelivered } = await import("@/lib/db/phone-messages");
const { smsNotDelivered } = await import("@/lib/messaging/notify");
const { POST } = await import("./route");

const post = (body: string, key = "s3cret") =>
  POST(new NextRequest(`https://x.test/api/messaging/sms-report?key=${key}`, { method: "POST", body }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("AFRICASTALKING_CALLBACK_SECRET", "s3cret");
});
afterEach(() => vi.unstubAllEnvs());

it("refuses a wrong secret, and everything without one", async () => {
  expect((await post("id=a&status=Failed", "guess")).status).toBe(401);
  vi.stubEnv("AFRICASTALKING_CALLBACK_SECRET", "");
  expect((await post("id=a&status=Failed", "")).status).toBe(401);
  expect(smsNotDelivered).not.toHaveBeenCalled();
});

it("records only final results", async () => {
  for (const status of ["Sent", "Submitted", "Buffered"]) expect((await post(`id=a&status=${status}`)).status).toBe(200);
  expect(markSmsDelivered).not.toHaveBeenCalled();
  expect(smsNotDelivered).not.toHaveBeenCalled();
  await post("id=a&status=Success&phoneNumber=%2B243991234567");
  expect(markSmsDelivered).toHaveBeenCalledExactlyOnceWith("a");
  await post("id=b&status=Failed&failureReason=DeliveryFailure");
  expect(smsNotDelivered).toHaveBeenCalledExactlyOnceWith("b");
});

it("stops messages to a number that opted out, with the + encoded or not", async () => {
  await post("senderId=CyberPolCo&phoneNumber=%2B243991234567");
  await post("senderId=CyberPolCo&phoneNumber=+243991234567");
  expect(vi.mocked(stopPhone).mock.calls).toEqual([["+243991234567"], ["+243991234567"]]);
});

it("refuses reports it doesn't know", async () => {
  expect((await post("text=hello")).status).toBe(400);
});
