import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AcademyApplication } from "@/lib/db/academy-applications";

vi.mock("@/lib/db/academy-applications", () => ({
  claimAcademyApplicationForActivation: vi.fn(),
  setAcademyApplicationStatus: vi.fn(),
}));
vi.mock("@/lib/db/academy", () => ({
  getEnrollmentByStudentId: vi.fn(),
  getEnrollmentsByStudentId: vi.fn(),
  getNextStudentId: vi.fn(),
  saveAcademyEnrollment: vi.fn(),
}));
vi.mock("@/lib/db/login-ids", () => ({ nextLoginId: vi.fn() }));
vi.mock("@/lib/db/users", () => ({ getUserById: vi.fn(), saveUser: vi.fn(), updateUserPassword: vi.fn() }));
vi.mock("@/lib/email/templates", () => ({ renderTemplate: vi.fn(async () => ({ subject: "s", html: "h" })) }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));

const apps = await import("@/lib/db/academy-applications");
const academy = await import("@/lib/db/academy");
const { nextLoginId } = await import("@/lib/db/login-ids");
const { saveUser } = await import("@/lib/db/users");
const { renderTemplate } = await import("@/lib/email/templates");
const { sendEmail } = await import("@/lib/email");
const { activateAcademyApplicationFromPayment, approveAcademyApplicationManually, generateTempPassword } = await import(
  "./registration"
);

function makeApplication(overrides: Partial<AcademyApplication> = {}): AcademyApplication {
  return {
    id: "app-1",
    token: "tok",
    status: "paid",
    firstName: "Ada",
    lastName: "Mbuyi",
    email: "ada@example.com",
    phone: "+243991234567",
    locale: "fr",
    courseIds: ["course-a", "course-b"],
    answers: {},
    feeCents: 500,
    studentId: null,
    userId: null,
    createdAt: "2026-11-26T00:00:00.000Z",
    updatedAt: "2026-11-26T00:00:00.000Z",
    reviewedBy: null,
    reviewedAt: null,
    reviewNote: null,
    ...overrides,
  };
}

describe("activateAcademyApplicationFromPayment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(academy.getNextStudentId).mockResolvedValue("CPC26A26M003");
    vi.mocked(academy.getEnrollmentsByStudentId).mockResolvedValue([]);
    vi.mocked(academy.getEnrollmentByStudentId).mockResolvedValue({ id: "enr-1" } as never);
    vi.mocked(nextLoginId).mockResolvedValue("cpcac00126@cyberpolco.com");
  });

  it("does nothing when the application can't be claimed (already activated or rejected)", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(undefined);
    await activateAcademyApplicationFromPayment("app-1");
    expect(academy.saveAcademyEnrollment).not.toHaveBeenCalled();
    expect(saveUser).not.toHaveBeenCalled();
  });

  it("only activates from pending_payment/payment_failed when triggered by a payment", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(undefined);
    await activateAcademyApplicationFromPayment("app-1");
    expect(apps.claimAcademyApplicationForActivation).toHaveBeenCalledWith("app-1", ["pending_payment", "payment_failed"]);
  });

  it("creates one enrollment per course, a must-change-password viewer login, emails it, and completes", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(makeApplication());
    await activateAcademyApplicationFromPayment("app-1");

    expect(academy.saveAcademyEnrollment).toHaveBeenCalledTimes(2);
    expect(vi.mocked(academy.saveAcademyEnrollment).mock.calls.map(([e]) => e.courseId)).toEqual(["course-a", "course-b"]);
    expect(saveUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "cpcac00126@cyberpolco.com",
        role: "viewer",
        viewerType: "academy_student",
        linkedId: "enr-1",
        mustChangePassword: true,
      })
    );
    expect(renderTemplate).toHaveBeenCalledWith(
      "academy_account_ready",
      "fr",
      expect.objectContaining({ loginId: "cpcac00126@cyberpolco.com" })
    );
    expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({ to: "ada@example.com" }));
    expect(apps.setAcademyApplicationStatus).toHaveBeenLastCalledWith("app-1", "completed");
  });

  it("resumes a half-finished activation without a second Student ID, enrollment or login", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(
      makeApplication({ studentId: "CPC26A26M003", userId: "user-1" })
    );
    vi.mocked(academy.getEnrollmentsByStudentId).mockResolvedValue([{ courseId: "course-a" }] as never);
    await activateAcademyApplicationFromPayment("app-1");

    expect(academy.getNextStudentId).not.toHaveBeenCalled();
    expect(vi.mocked(academy.saveAcademyEnrollment).mock.calls.map(([e]) => e.courseId)).toEqual(["course-b"]);
    expect(saveUser).not.toHaveBeenCalled();
    expect(apps.setAcademyApplicationStatus).toHaveBeenLastCalledWith("app-1", "completed");
  });

  it("still completes when the login email fails to send", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(makeApplication());
    vi.mocked(sendEmail).mockRejectedValueOnce(new Error("Resend down"));
    await activateAcademyApplicationFromPayment("app-1");
    expect(apps.setAcademyApplicationStatus).toHaveBeenLastCalledWith("app-1", "completed");
  });
});

describe("approveAcademyApplicationManually", () => {
  beforeEach(() => vi.clearAllMocks());

  it("can also rescue an application stuck in paid, and records the reviewer", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(
      makeApplication({ studentId: "CPC26A26M003", userId: "user-1" })
    );
    vi.mocked(academy.getEnrollmentsByStudentId).mockResolvedValue([
      { courseId: "course-a" },
      { courseId: "course-b" },
    ] as never);

    expect(await approveAcademyApplicationManually("app-1", { userId: "admin-1" }, "paid cash")).toBe(true);
    expect(apps.claimAcademyApplicationForActivation).toHaveBeenCalledWith("app-1", [
      "pending_payment",
      "payment_failed",
      "paid",
    ]);
    expect(apps.setAcademyApplicationStatus).toHaveBeenCalledWith(
      "app-1",
      "paid",
      expect.objectContaining({ reviewedBy: "admin-1", reviewNote: "paid cash" })
    );
  });

  it("returns false when there's nothing to approve", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(undefined);
    expect(await approveAcademyApplicationManually("app-1", { userId: "admin-1" }, null)).toBe(false);
  });
});

describe("generateTempPassword", () => {
  it("is 12 characters with no easily-confused ones", () => {
    for (let i = 0; i < 50; i++) {
      const pw = generateTempPassword();
      expect(pw).toHaveLength(12);
      expect(pw).not.toMatch(/[0O1lI]/);
    }
  });
});
