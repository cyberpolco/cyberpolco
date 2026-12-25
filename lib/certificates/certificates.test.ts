import { beforeEach, describe, expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";

vi.mock("@/lib/db/academy", () => ({
  getAcademyCourseById: vi.fn(), getAcademyEnrollmentById: vi.fn(),
  getQuizSubmissionsForEnrollment: vi.fn(async () => []), setEnrollmentCertificate: vi.fn(),
}));
vi.mock("@/lib/db/certificates", () => ({
  createCertificate: vi.fn(async () => true), getCertificateByNumber: vi.fn(async () => undefined),
  getCertificatesForEnrollment: vi.fn(async () => []),
}));
vi.mock("@/lib/db/settings", () => ({ getSettings: vi.fn() }));
vi.mock("@/lib/db/users", () => ({ getUsers: vi.fn() }));
vi.mock("@/lib/email/templates", () => ({ sendTemplatedEmail: vi.fn() }));
vi.mock("@/lib/files/private-store", () => ({ putPrivateFile: vi.fn(async (p: string) => `https://blob.test/${p}`) }));
vi.mock("@/lib/problems/report", () => ({ reportProblem: vi.fn() }));

const academy = await import("@/lib/db/academy");
const certs = await import("@/lib/db/certificates");
const { getSettings } = await import("@/lib/db/settings");
const { getUsers } = await import("@/lib/db/users");
const { sendTemplatedEmail } = await import("@/lib/email/templates");
const { putPrivateFile } = await import("@/lib/files/private-store");
const { reportProblem } = await import("@/lib/problems/report");
const { issueCertificate, previewCertificate } = await import("./service");
const { certificateNumber, parseCertificateNumber } = await import("./number");
const { honoursFor } = await import("./honours");
const { CERTIFICATE_SETTINGS_DEFAULTS } = await import("./settings");

const ask = { enrollmentId: "e1", studentName: "  Ada   Mbuyi ", language: "both" as const, issuedBy: "u" };

function setUp({ enrollment = {}, signatoryName = "A. Boss" } = {}) {
  vi.mocked(academy.getAcademyEnrollmentById).mockResolvedValue({
    id: "e1", studentId: "S1", email: "a@x.io", courseId: "k1", completedLessonIds: ["l1"], teacherId: null,
    learningMode: "classroom", certificateIssued: false, ...enrollment,
  } as never);
  vi.mocked(academy.getAcademyCourseById).mockResolvedValue({
    id: "k1", fr: { title: "Cours" }, en: { title: "Course" }, modules: [{ lessons: [{ id: "l1" }], test: null }],
    finalExam: null, passMark: null, durationHours: 1, createdBy: "t1",
  } as never);
  vi.mocked(getUsers).mockResolvedValue([{ id: "t1", name: "T. Eacher", role: "teacher" }] as never);
  vi.mocked(getSettings).mockResolvedValue({ certificateSettings: { ...CERTIFICATE_SETTINGS_DEFAULTS, signatoryName } } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("ADMIN_SESSION_SECRET", "test-secret");
  setUp();
});

describe("certificateNumber", () => {
  const about = { studentId: "S1", courseId: "k1", issuedAt: new Date("2026-12-31T22:30:00.000Z") };

  it("is the same for the same details, and different otherwise", () => {
    expect(certificateNumber(about)).toBe(certificateNumber(about));
    expect(certificateNumber({ ...about, studentId: "S2" })).not.toBe(certificateNumber(about));
    expect(certificateNumber(about, 2)).not.toContain(certificateNumber(about));
  });

  it("uses the date in the DRC", () => {
    expect(certificateNumber(about)).toMatch(/^CPC-CERT-27-/);
  });

  it("is accepted back as typed", () => {
    const number = certificateNumber(about, 2);
    expect(parseCertificateNumber(` ${number.toLowerCase()} `)).toBe(number);
    expect(parseCertificateNumber("CPC-CERT-26-7K4QX9-2")).toBe("CPC-CERT-26-7K4QX9-2"); // older ones
    for (const bad of ["", "CPC-CERT-26-7K4QX", "CPC-CERT-26-7K4QX0", "' OR 1=1"]) {
      expect(parseCertificateNumber(bad)).toBeUndefined();
    }
  });
});

it("gives honours from 70, 80 and 90", () => {
  expect([null, 69, 70, 79, 80, 89, 90].map(honoursFor)).toEqual([
    null, null, "distinction", "distinction", "high", "high", "highest",
  ]);
});

describe("issueCertificate", () => {
  it("stores, records and emails a two-page certificate named after its number", async () => {
    const result = await issueCertificate(ask);
    if (!result.ok) throw new Error(result.message);
    const { number, studentName, fileUrl } = result.certificate;
    expect(studentName).toBe("Ada Mbuyi");
    expect(fileUrl).toBe(`https://blob.test/certificates/${number}.pdf`);
    expect(academy.setEnrollmentCertificate).toHaveBeenCalledWith("e1", fileUrl);
    expect(vi.mocked(sendTemplatedEmail).mock.calls[0][0]).toMatchObject({ key: "certificate_ready", to: "a@x.io", locale: "fr" });
    const pdf = await PDFDocument.load(vi.mocked(putPrivateFile).mock.calls[0][1]);
    expect(pdf.getPageCount()).toBe(2);
    expect(pdf.getTitle()).toBe(number);
  });

  it("takes a completely different number when the first is taken, as on a same-day replacement", async () => {
    vi.mocked(certs.getCertificateByNumber).mockClear().mockResolvedValueOnce({ revokedAt: "2026-12-24" } as never);
    const result = await issueCertificate(ask);
    if (!result.ok) throw new Error(result.message);
    const taken = vi.mocked(certs.getCertificateByNumber).mock.calls[0][0];
    expect(result.certificate.number).toMatch(/^CPC-CERT-\d{2}-[2-9A-HJ-NP-Z]{6}$/);
    expect(result.certificate.number.slice(-6)).not.toBe(taken.slice(-6));
  });

  it("refuses when something is missing or it was already issued", async () => {
    const refused = async () => expect(await issueCertificate(ask)).toMatchObject({ ok: false });
    setUp({ enrollment: { completedLessonIds: [] } });
    await refused();
    setUp({ enrollment: { teacherId: "gone" } });
    await refused();
    setUp({ signatoryName: "" });
    await refused();
    setUp({ enrollment: { certificateIssued: true } });
    await refused();
    setUp();
    vi.mocked(certs.getCertificatesForEnrollment).mockResolvedValueOnce([{ revokedAt: null }] as never);
    await refused();
    expect(putPrivateFile).not.toHaveBeenCalled();
  });

  it("keeps the certificate when the email fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(sendTemplatedEmail).mockRejectedValueOnce(new Error("down"));
    expect((await issueCertificate(ask)).ok).toBe(true);
    expect(reportProblem).toHaveBeenCalled();
  });

  it("draws names a font can't show, and very long ones", async () => {
    expect((await previewCertificate({ ...ask, studentName: "李 Ngũgĩ 🎓 " + "W".repeat(60) })).ok).toBe(true);
    expect(certs.createCertificate).not.toHaveBeenCalled();
  });
});
