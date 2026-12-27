import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/users", () => ({ getTechnicianEmails: vi.fn(), getSuperAdminEmails: vi.fn(), getHelpAlertPhones: vi.fn(async () => []) }));
vi.mock("@/lib/messaging/notify", () => ({ notifyByPhone: vi.fn() }));
vi.mock("@/lib/email/templates", () => ({ sendTemplatedEmail: vi.fn() }));

const { getTechnicianEmails, getSuperAdminEmails, getHelpAlertPhones } = await import("@/lib/db/users");
const { sendTemplatedEmail } = await import("@/lib/email/templates");
const { notifyByPhone } = await import("@/lib/messaging/notify");
const { notifyTechniciansOfHelpRequest } = await import("./notify-technicians");

const request = { siteId: "s1", requestedAt: "2027-01-05T09:00:00.000Z" };

describe("notifyTechniciansOfHelpRequest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSuperAdminEmails).mockResolvedValue([]);
  });

  it("sends one email per technician", async () => {
    vi.mocked(getTechnicianEmails).mockResolvedValue(["tech1@example.com", "tech2@example.com"]);
    vi.mocked(sendTemplatedEmail).mockResolvedValue({ simulated: true });

    await notifyTechniciansOfHelpRequest({ clientName: "Ada", clientId: "CL-001", siteName: "HQ", ...request });

    expect(sendTemplatedEmail).toHaveBeenCalledTimes(2);
    expect(sendTemplatedEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        key: "starlink_help_notify_technician",
        to: "tech1@example.com",
      })
    );
    expect(sendTemplatedEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "tech2@example.com" })
    );
  });

  it("also emails every super admin", async () => {
    vi.mocked(getTechnicianEmails).mockResolvedValue(["tech1@example.com"]);
    vi.mocked(getSuperAdminEmails).mockResolvedValue(["admin1@example.com", "admin2@example.com"]);
    vi.mocked(sendTemplatedEmail).mockResolvedValue({ simulated: true });

    await notifyTechniciansOfHelpRequest({ clientName: "Ada", clientId: "CL-001", siteName: "HQ", ...request });

    expect(sendTemplatedEmail).toHaveBeenCalledTimes(3);
    expect(sendTemplatedEmail).toHaveBeenCalledWith(expect.objectContaining({ to: "admin1@example.com" }));
    expect(sendTemplatedEmail).toHaveBeenCalledWith(expect.objectContaining({ to: "admin2@example.com" }));
  });

  it("doesn't double-email an address holding both roles", async () => {
    vi.mocked(getTechnicianEmails).mockResolvedValue(["both@example.com"]);
    vi.mocked(getSuperAdminEmails).mockResolvedValue(["both@example.com"]);
    vi.mocked(sendTemplatedEmail).mockResolvedValue({ simulated: true });

    await notifyTechniciansOfHelpRequest({ clientName: "Ada", clientId: "CL-001", siteName: "HQ", ...request });

    expect(sendTemplatedEmail).toHaveBeenCalledTimes(1);
  });

  it("escapes HTML in the substituted variables", async () => {
    vi.mocked(getTechnicianEmails).mockResolvedValue(["tech1@example.com"]);
    vi.mocked(sendTemplatedEmail).mockResolvedValue({ simulated: true });

    await notifyTechniciansOfHelpRequest({
      clientName: '<script>alert("x")</script>',
      clientId: "CL-001",
      siteName: "HQ", ...request });

    expect(sendTemplatedEmail).toHaveBeenCalledWith(
      expect.objectContaining({ vars: expect.objectContaining({ clientName: expect.not.stringContaining("<script>") }) })
    );
  });

  it("continues sending to the rest when one recipient's send fails", async () => {
    vi.mocked(getTechnicianEmails).mockResolvedValue(["tech1@example.com", "tech2@example.com"]);
    vi.mocked(sendTemplatedEmail)
      .mockRejectedValueOnce(new Error("Resend is down"))
      .mockResolvedValueOnce({ simulated: true });

    await expect(
      notifyTechniciansOfHelpRequest({ clientName: "Ada", clientId: "CL-001", siteName: "HQ", ...request })
    ).resolves.toBeUndefined();

    expect(sendTemplatedEmail).toHaveBeenCalledTimes(2);
  });

  it("does not throw when there are no technicians or super admins", async () => {
    vi.mocked(getTechnicianEmails).mockResolvedValue([]);

    await expect(
      notifyTechniciansOfHelpRequest({ clientName: "Ada", clientId: "CL-001", siteName: "HQ", ...request })
    ).resolves.toBeUndefined();
    expect(sendTemplatedEmail).not.toHaveBeenCalled();
  });

  it("also messages staff phones, once per request, even when the emails fail", async () => {
    vi.mocked(getTechnicianEmails).mockResolvedValue(["tech1@example.com"]);
    vi.mocked(sendTemplatedEmail).mockRejectedValue(new Error("Resend is down"));
    vi.mocked(getHelpAlertPhones).mockResolvedValueOnce(["+243991234567"]);

    await notifyTechniciansOfHelpRequest({ clientName: "Ada", clientId: "CL-001", siteName: "HQ", ...request });

    expect(notifyByPhone).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ phone: "+243991234567", audience: "staff", dedupeKey: `help:s1:${request.requestedAt}:+243991234567` })
    );
  });
});
