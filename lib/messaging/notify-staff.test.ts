import { beforeEach, expect, it, vi } from "vitest";

vi.mock("@/lib/db/users", () => ({ getStaffPhones: vi.fn() }));
vi.mock("./notify", () => ({ whatsappOffered: vi.fn(), notifyByPhone: vi.fn() }));

const { getStaffPhones } = await import("@/lib/db/users");
const { notifyByPhone, whatsappOffered } = await import("./notify");
const { notifyStaffByPhone } = await import("./notify-staff");

const message = { template: "job_application_text", vars: { jobTitle: "Engineer" }, dedupeKey: "application:1" } as const;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(whatsappOffered).mockResolvedValue(true);
  vi.mocked(getStaffPhones).mockResolvedValue(["+243990000001", "+243990000002"]);
});

it("alerts each person once, as staff", async () => {
  await notifyStaffByPhone({ roles: ["hr_recruiter"] }, message);
  expect(getStaffPhones).toHaveBeenCalledWith({ roles: ["hr_recruiter"] });
  expect(vi.mocked(notifyByPhone).mock.calls.map(([n]) => [n.dedupeKey, n.audience])).toEqual([
    ["application:1:+243990000001", "staff"],
    ["application:1:+243990000002", "staff"],
  ]);
});

it("does nothing while WhatsApp is off, and never throws", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(whatsappOffered).mockResolvedValueOnce(false);
  await notifyStaffByPhone({ userId: "u1" }, message);
  expect(getStaffPhones).not.toHaveBeenCalled();
  vi.mocked(getStaffPhones).mockRejectedValue(new Error("database down"));
  await expect(notifyStaffByPhone({ userId: "u1" }, message)).resolves.toBeUndefined();
  expect(notifyByPhone).not.toHaveBeenCalled();
});
