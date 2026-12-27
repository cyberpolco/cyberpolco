import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AcademyApplication } from "@/lib/db/academy-applications";

vi.mock("@/lib/db/academy-applications", () => ({
  claimAcademyApplicationForActivation: vi.fn(),
  setAcademyApplicationStatus: vi.fn(),
}));
vi.mock("@/lib/db/academy", () => ({
  getAcademyCourseById: vi.fn(async (id: string) => ({ id, fr: { title: `Cours ${id}` }, en: { title: `Course ${id}` } })),
  getEnrollmentByStudentId: vi.fn(),
  getEnrollmentsByStudentId: vi.fn(),
  getNextStudentId: vi.fn(),
  saveAcademyEnrollment: vi.fn(),
}));
vi.mock("@/lib/db/intakes", () => ({ getIntakeById: vi.fn() }));
vi.mock("@/lib/db/login-ids", () => ({ nextLoginId: vi.fn() }));
vi.mock("@/lib/db/users", () => ({ getUserById: vi.fn(), saveUser: vi.fn(), updateUserPassword: vi.fn() }));
vi.mock("@/lib/email/templates", () => ({ renderTemplate: vi.fn(async () => ({ subject: "s", html: "h" })) }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));
vi.mock("@/lib/receipts/generate", () => ({ issueRegistrationReceipt: vi.fn() }));
vi.mock("@/lib/db/receipts", () => ({ getReceiptsForReference: vi.fn(async () => []) }));
vi.mock("@/lib/db/learner-profiles", () => ({ saveLearnerProfile: vi.fn() }));
vi.mock("@/lib/db/phone-consents", () => ({ grantPhoneConsentFromRegistration: vi.fn() }));
vi.mock("@/lib/messaging/notify", () => ({ notifyByPhone: vi.fn() }));
vi.mock("@/lib/db/referrals", () => ({ creditReferral: vi.fn() }));

const apps = await import("@/lib/db/academy-applications");
const academy = await import("@/lib/db/academy");
const { getIntakeById } = await import("@/lib/db/intakes");
const { nextLoginId } = await import("@/lib/db/login-ids");
const { getUserById, saveUser } = await import("@/lib/db/users");
const { renderTemplate } = await import("@/lib/email/templates");
const { sendEmail } = await import("@/lib/email");
const { issueRegistrationReceipt } = await import("@/lib/receipts/generate");
const { creditReferral } = await import("@/lib/db/referrals");
const { grantPhoneConsentFromRegistration } = await import("@/lib/db/phone-consents");
const { notifyByPhone } = await import("@/lib/messaging/notify");
const { PDFDocument } = await import("pdf-lib");

async function onePagePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.addPage();
  return doc.save();
}
const { activateAcademyApplicationFromPayment, approveAcademyApplicationManually, generateTempPassword } = await import(
  "./registration"
);

const TX = { id: "tx-1", pawapayId: "pp-1", referenceType: "academy_registration", referenceId: "app-1", amount: "5.00", currency: "USD" } as const;

function makeApplication(overrides: Partial<AcademyApplication> = {}): AcademyApplication {
  return {
    id: "app-1",
    token: "tok",
    status: "paid",
    firstName: "Ada",
    lastName: "Mbuyi",
    email: "ada@example.com",
    phone: "+243991234567",
    referralCode: null,
    teacherId: null,
    intakeIds: {},
    whatsappOptIn: false,
    termsVersion: "terms-1.0",
    termsAgreedAt: "2026-12-27T10:00:00.000Z",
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

  it("saves the WhatsApp choice only when ticked, and never says the login was emailed when it wasn't", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(makeApplication());
    await activateAcademyApplicationFromPayment("app-1", TX);
    expect(grantPhoneConsentFromRegistration).not.toHaveBeenCalled();
    vi.mocked(notifyByPhone).mockClear();

    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(makeApplication({ whatsappOptIn: true }));
    vi.mocked(sendEmail).mockRejectedValueOnce(new Error("Resend is down"));
    await activateAcademyApplicationFromPayment("app-1", TX);
    expect(grantPhoneConsentFromRegistration).toHaveBeenCalledExactlyOnceWith("+243991234567", "fr");
    expect(notifyByPhone).not.toHaveBeenCalled();
  });

  it("does nothing when the application can't be claimed (already activated or rejected)", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(undefined);
    await activateAcademyApplicationFromPayment("app-1", TX);
    expect(academy.saveAcademyEnrollment).not.toHaveBeenCalled();
    expect(saveUser).not.toHaveBeenCalled();
  });

  it("puts the learner in the intake they picked; a teacher's link beats the intake's teacher", async () => {
    vi.mocked(getIntakeById).mockResolvedValue({
      id: "i1", courseId: "course-a", endDate: "2999-01-01", teacherId: "t-intake",
    } as never);
    const saved = () => vi.mocked(academy.saveAcademyEnrollment).mock.calls.map(([e]) => [e.intakeId, e.teacherId]);

    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(
      makeApplication({ intakeIds: { "course-a": "i1" } })
    );
    await activateAcademyApplicationFromPayment("app-1", TX);
    expect(saved()).toEqual([["i1", "t-intake"], [null, null]]);

    vi.mocked(academy.saveAcademyEnrollment).mockClear();
    vi.mocked(getUserById).mockResolvedValue({ id: "t-link", name: "Link", role: "teacher" } as never);
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(
      makeApplication({ intakeIds: { "course-a": "i1" }, teacherId: "t-link" })
    );
    await activateAcademyApplicationFromPayment("app-1", TX);
    expect(saved()).toEqual([["i1", "t-link"], [null, "t-link"]]);
  });

  it("credits the referrer when the friend's account is created", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(makeApplication({ referralCode: "ABCD2345" }));
    await activateAcademyApplicationFromPayment("app-1", TX);
    expect(creditReferral).toHaveBeenCalledWith({
      code: "ABCD2345",
      referredApplicationId: "app-1",
      referredStudentId: "CPC26A26M003",
    });
    expect(apps.setAcademyApplicationStatus).toHaveBeenLastCalledWith("app-1", "completed");
  });

  it("doesn't credit anyone without a referral code, and a credit failure doesn't block activation", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(makeApplication());
    await activateAcademyApplicationFromPayment("app-1", TX);
    expect(creditReferral).not.toHaveBeenCalled();

    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(makeApplication({ referralCode: "ABCD2345" }));
    vi.mocked(creditReferral).mockRejectedValueOnce(new Error("db down"));
    await activateAcademyApplicationFromPayment("app-1", TX);
    expect(apps.setAcademyApplicationStatus).toHaveBeenLastCalledWith("app-1", "completed");
  });

  it("assigns every course to the teacher whose registration link was used", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(makeApplication({ teacherId: "t1" }));
    vi.mocked(getUserById).mockResolvedValueOnce({ id: "t1", name: "T. Eacher", role: "teacher" } as never);
    await activateAcademyApplicationFromPayment("app-1", TX);
    expect(vi.mocked(academy.saveAcademyEnrollment).mock.calls.map(([e]) => e.teacherId)).toEqual(["t1", "t1"]);
  });

  it("leaves the learner unassigned without a link, or if that person no longer teaches", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValueOnce(makeApplication());
    await activateAcademyApplicationFromPayment("app-1", TX);
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValueOnce(makeApplication({ teacherId: "t1" }));
    vi.mocked(getUserById).mockResolvedValueOnce({ id: "t1", name: "T. Eacher", role: "technician" } as never);
    await activateAcademyApplicationFromPayment("app-1", TX);
    expect(new Set(vi.mocked(academy.saveAcademyEnrollment).mock.calls.map(([e]) => e.teacherId))).toEqual(new Set([null]));
  });

  it("only activates from pending_payment/payment_failed when triggered by a payment", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(undefined);
    await activateAcademyApplicationFromPayment("app-1", TX);
    expect(apps.claimAcademyApplicationForActivation).toHaveBeenCalledWith("app-1", ["pending_payment", "payment_failed"]);
  });

  it("creates one enrollment per course, a must-change-password viewer login, emails it, and completes", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(makeApplication());
    await activateAcademyApplicationFromPayment("app-1", TX);

    expect(academy.saveAcademyEnrollment).toHaveBeenCalledTimes(2);
    expect(vi.mocked(academy.saveAcademyEnrollment).mock.calls.map(([e]) => e.courseId)).toEqual(["course-a", "course-b"]);
    expect(saveUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "cpcac00126@cyberpolco.com",
        role: "viewer",
        viewerType: "academy_student",
        linkedId: "enr-1",
        mustChangePassword: true,
        // Agreed on the form, so not asked again at first login.
        policyVersion: "terms-1.0",
        policyAgreedAt: "2026-12-27T10:00:00.000Z",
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

  it("attaches one PDF with the proof of registration and the deposit's receipt to that first email", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(makeApplication());
    vi.mocked(issueRegistrationReceipt).mockResolvedValue({
      receiptNumber: "REC-CPC-ACAD-26001",
      fileName: "REC-CPC-ACAD-26001.pdf",
      pdfBytes: await onePagePdf(),
    });
    await activateAcademyApplicationFromPayment("app-1", TX);

    expect(issueRegistrationReceipt).toHaveBeenCalledWith(expect.objectContaining({ id: "app-1" }), TX);
    const [{ attachments }] = vi.mocked(sendEmail).mock.calls[0];
    expect(attachments).toHaveLength(1);
    expect(attachments![0].filename).toBe("CyberPolCo-Inscription-CPC26A26M003.pdf");
    const pdf = await PDFDocument.load(Buffer.from(attachments![0].content, "base64"));
    expect(pdf.getPageCount()).toBe(2);
  });

  it("still sends the proof of registration alone if the receipt can't be issued", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(makeApplication());
    vi.mocked(issueRegistrationReceipt).mockRejectedValueOnce(new Error("blob down"));
    await activateAcademyApplicationFromPayment("app-1", TX);

    const [{ attachments }] = vi.mocked(sendEmail).mock.calls[0];
    const pdf = await PDFDocument.load(Buffer.from(attachments![0].content, "base64"));
    expect(pdf.getPageCount()).toBe(1);
  });

  it("resumes a half-finished activation without a second Student ID, enrollment or login", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(
      makeApplication({ studentId: "CPC26A26M003", userId: "user-1" })
    );
    vi.mocked(academy.getEnrollmentsByStudentId).mockResolvedValue([{ courseId: "course-a" }] as never);
    await activateAcademyApplicationFromPayment("app-1", TX);

    expect(academy.getNextStudentId).not.toHaveBeenCalled();
    expect(vi.mocked(academy.saveAcademyEnrollment).mock.calls.map(([e]) => e.courseId)).toEqual(["course-b"]);
    expect(saveUser).not.toHaveBeenCalled();
    expect(apps.setAcademyApplicationStatus).toHaveBeenLastCalledWith("app-1", "completed");
  });

  it("still completes when the login email fails to send", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(makeApplication());
    vi.mocked(sendEmail).mockRejectedValueOnce(new Error("Resend down"));
    await activateAcademyApplicationFromPayment("app-1", TX);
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
    // Already had a login, so no second "account ready" email.
    expect(sendEmail).not.toHaveBeenCalled();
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

  it("sends the same first email with the PDF when approving a fresh application, receipting without a deposit", async () => {
    vi.mocked(apps.claimAcademyApplicationForActivation).mockResolvedValue(makeApplication({ status: "pending_payment" }));
    vi.mocked(academy.getNextStudentId).mockResolvedValue("CPC26A26M003");
    vi.mocked(academy.getEnrollmentsByStudentId).mockResolvedValue([]);
    vi.mocked(academy.getEnrollmentByStudentId).mockResolvedValue({ id: "enr-1" } as never);
    vi.mocked(nextLoginId).mockResolvedValue("cpcac00126@cyberpolco.com");

    await approveAcademyApplicationManually("app-1", { userId: "admin-1" }, "paid cash");
    expect(issueRegistrationReceipt).toHaveBeenCalledWith(expect.objectContaining({ id: "app-1" }), null);
    expect(vi.mocked(sendEmail).mock.calls[0][0].attachments).toHaveLength(1);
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
