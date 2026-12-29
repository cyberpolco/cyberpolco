import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/users", () => ({ getTechnicianEmails: vi.fn(), getSuperAdminEmails: vi.fn() }));
vi.mock("@/lib/messaging/notify-staff", () => ({ notifyStaffByPhone: vi.fn() }));
vi.mock("@/lib/email/templates", () => ({ sendTemplatedEmail: vi.fn() }));

const { getTechnicianEmails, getSuperAdminEmails } = await import("@/lib/db/users");
const { sendTemplatedEmail } = await import("@/lib/email/templates");
const { notifyStaffByPhone } = await import("@/lib/messaging/notify-staff");
const { notifyStaffOfReport } = await import("./notify-report");

const report = {
  id: "r1", type: "client", name: "Ada", code: "CL-001",
  category: "connection", subjectName: "HQ", message: "No internet\nsince Monday",
} as const;

describe("notifyStaffOfReport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSuperAdminEmails).mockResolvedValue([]);
  });

  it("sends one email per technician", async () => {
    vi.mocked(getTechnicianEmails).mockResolvedValue(["tech1@example.com", "tech2@example.com"]);
    vi.mocked(sendTemplatedEmail).mockResolvedValue({ simulated: true });

    await notifyStaffOfReport(report);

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

    await notifyStaffOfReport(report);

    expect(sendTemplatedEmail).toHaveBeenCalledTimes(3);
    expect(sendTemplatedEmail).toHaveBeenCalledWith(expect.objectContaining({ to: "admin1@example.com" }));
    expect(sendTemplatedEmail).toHaveBeenCalledWith(expect.objectContaining({ to: "admin2@example.com" }));
  });

  it("doesn't double-email an address holding both roles", async () => {
    vi.mocked(getTechnicianEmails).mockResolvedValue(["both@example.com"]);
    vi.mocked(getSuperAdminEmails).mockResolvedValue(["both@example.com"]);
    vi.mocked(sendTemplatedEmail).mockResolvedValue({ simulated: true });

    await notifyStaffOfReport(report);

    expect(sendTemplatedEmail).toHaveBeenCalledTimes(1);
  });

  it("escapes HTML in the substituted variables", async () => {
    vi.mocked(getTechnicianEmails).mockResolvedValue(["tech1@example.com"]);
    vi.mocked(sendTemplatedEmail).mockResolvedValue({ simulated: true });

    await notifyStaffOfReport({ ...report, name: "<script>", message: "<script>\nsecond line" });

    expect(sendTemplatedEmail).toHaveBeenCalledWith(
      expect.objectContaining({ vars: expect.objectContaining({ clientName: "&lt;script&gt;", message: "&lt;script&gt;<br>second line" }) })
    );
  });

  it("continues sending to the rest when one recipient's send fails", async () => {
    vi.mocked(getTechnicianEmails).mockResolvedValue(["tech1@example.com", "tech2@example.com"]);
    vi.mocked(sendTemplatedEmail)
      .mockRejectedValueOnce(new Error("Resend is down"))
      .mockResolvedValueOnce({ simulated: true });

    await expect(
      notifyStaffOfReport(report)
    ).resolves.toBeUndefined();

    expect(sendTemplatedEmail).toHaveBeenCalledTimes(2);
  });

  it("does not throw when there are no technicians or super admins", async () => {
    vi.mocked(getTechnicianEmails).mockResolvedValue([]);

    await expect(
      notifyStaffOfReport(report)
    ).resolves.toBeUndefined();
    expect(sendTemplatedEmail).not.toHaveBeenCalled();
  });

  it("also messages staff phones, once per request, even when the emails fail", async () => {
    vi.mocked(getTechnicianEmails).mockResolvedValue(["tech1@example.com"]);
    vi.mocked(sendTemplatedEmail).mockRejectedValue(new Error("Resend is down"));

    await notifyStaffOfReport(report);

    expect(notifyStaffByPhone).toHaveBeenCalledExactlyOnceWith(
      { roles: ["technician", "super_admin"] },
      expect.objectContaining({ dedupeKey: "report:r1" })
    );
  });

  it("tells only super admins about a student, without naming them on WhatsApp", async () => {
    vi.mocked(getTechnicianEmails).mockResolvedValue(["tech1@example.com"]);
    vi.mocked(getSuperAdminEmails).mockResolvedValue(["admin1@example.com"]);
    vi.mocked(sendTemplatedEmail).mockResolvedValue({ simulated: true });

    await notifyStaffOfReport({ ...report, type: "student", category: "test", subjectName: "" });

    expect(sendTemplatedEmail).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ key: "student_report_notify", to: "admin1@example.com" })
    );
    expect(notifyStaffByPhone).toHaveBeenCalledExactlyOnceWith(
      { roles: ["super_admin"] },
      { template: "student_report_text", dedupeKey: "report:r1", vars: {} }
    );
  });
});
