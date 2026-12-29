import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionPayload } from "@/lib/auth/session";

vi.mock("@/lib/db/academy", () => ({
  getAcademyCourseById: vi.fn(),
  getAcademyCourses: vi.fn(async () => []),
  getAcademyEnrollments: vi.fn(async () => []),
  getSubmissionsPendingReview: vi.fn(),
  getAcademyEnrollmentById: vi.fn(),
  getEnrollmentsByStudentId: vi.fn(),
}));
vi.mock("@/lib/db/intakes", () => ({ getIntakeById: vi.fn() }));
vi.mock("@/lib/db/receipts", () => ({ getReceiptsByFileUrl: vi.fn() }));
vi.mock("@/lib/db/starlink", () => ({ getStarlinkClientById: vi.fn() }));
vi.mock("@/lib/db/starlink-invoices", () => ({ getInvoiceByFileUrl: vi.fn() }));

vi.mock("@/lib/db/course-teachers", () => ({ getCourseIdsTaughtBy: vi.fn(async () => new Set()) }));

const academy = await import("@/lib/db/academy");
const { getCourseIdsTaughtBy } = await import("@/lib/db/course-teachers");
const { getReceiptsByFileUrl } = await import("@/lib/db/receipts");
const { getStarlinkClientById } = await import("@/lib/db/starlink");
const { getInvoiceByFileUrl } = await import("@/lib/db/starlink-invoices");
const { canOpenFile } = await import("./access");

const URL_ = "https://x.private.blob.vercel-storage.com/file.pdf";
const user = (role: string, extra: object = {}) =>
  ({ userId: "u", email: "u@x.io", role, mustChangePassword: false, ...extra }) as unknown as SessionPayload;
const student = user("viewer", { viewerType: "academy_student", linkedId: "e1" });
const client = user("viewer", { viewerType: "starlink_client", linkedId: "c1" });

const enrollment = {
  id: "e1",
  studentId: "S1",
  courseId: "k1",
  feePaid: true,
  learningMode: "classroom",
  lessonAvailability: null,
  certificateIssued: true,
  certificateFileUrl: URL_,
};
const lesson = { id: "l1", materialUrl: URL_, availableAt: null as string | null };

function setUp(changes: { enrollment?: object; lesson?: object } = {}) {
  const own = { ...enrollment, ...changes.enrollment };
  vi.mocked(academy.getAcademyEnrollmentById).mockResolvedValue(own as never);
  vi.mocked(academy.getEnrollmentsByStudentId).mockResolvedValue([own] as never);
  vi.mocked(academy.getAcademyCourseById).mockResolvedValue({
    id: "k1",
    selfPacedFeeCents: 1000,
    classroomFeeCents: 1000,
    modules: [{ lessons: [{ ...lesson, ...changes.lesson }] }],
  } as never);
}

const receiptFor = (referenceType: string, referenceId: string) =>
  vi.mocked(getReceiptsByFileUrl).mockResolvedValue([{ referenceType, referenceId }] as never);

describe("canOpenFile", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setUp();
    vi.mocked(getStarlinkClientById).mockResolvedValue({ sites: [{ id: "s1" }] } as never);
  });

  it("opens CVs for recruiters only", async () => {
    expect(await canOpenFile(user("hr_recruiter"), "cvs", URL_)).toBe(true);
    for (const other of [user("teacher"), user("technician"), user("content_editor"), student, client]) {
      expect(await canOpenFile(other, "cvs", URL_)).toBe(false);
    }
  });

  it("refuses everyone until a temporary password is changed", async () => {
    expect(await canOpenFile(user("super_admin", { mustChangePassword: true }), "cvs", URL_)).toBe(false);
  });

  it("opens a receipt for the person who paid and the staff of that side", async () => {
    receiptFor("starlink_subscription", "s1");
    expect(await canOpenFile(client, "receipts", URL_)).toBe(true);
    expect(await canOpenFile(user("technician"), "receipts", URL_)).toBe(true);
    expect(await canOpenFile(user("teacher"), "receipts", URL_)).toBe(false);
    expect(await canOpenFile(student, "receipts", URL_)).toBe(false);

    receiptFor("academy_fee", "e1");
    expect(await canOpenFile(student, "receipts", URL_)).toBe(true);
    expect(await canOpenFile(user("teacher"), "receipts", URL_)).toBe(false);
    expect(await canOpenFile(client, "receipts", URL_)).toBe(false);
  });

  it("never opens a receipt for a teacher, even their own student's", async () => {
    setUp({ enrollment: { teacherId: "u" } });
    receiptFor("academy_fee", "e1");
    expect(await canOpenFile(user("teacher"), "receipts", URL_)).toBe(false);
  });

  it("refuses someone else's receipt", async () => {
    receiptFor("starlink_subscription", "other-site");
    expect(await canOpenFile(client, "receipts", URL_)).toBe(false);
    receiptFor("academy_fee", "other-enrollment");
    expect(await canOpenFile(student, "receipts", URL_)).toBe(false);
  });

  it("opens an invoice for its own client, unless it's void", async () => {
    vi.mocked(getInvoiceByFileUrl).mockResolvedValue({ clientId: "c1", status: "unpaid" } as never);
    expect(await canOpenFile(client, "invoices", URL_)).toBe(true);
    expect(await canOpenFile(student, "invoices", URL_)).toBe(false);
    vi.mocked(getInvoiceByFileUrl).mockResolvedValue({ clientId: "c2", status: "unpaid" } as never);
    expect(await canOpenFile(client, "invoices", URL_)).toBe(false);
    vi.mocked(getInvoiceByFileUrl).mockResolvedValue({ clientId: "c1", status: "void" } as never);
    expect(await canOpenFile(client, "invoices", URL_)).toBe(false);
  });

  it("opens a student's own certificate once issued", async () => {
    expect(await canOpenFile(student, "certificates", URL_)).toBe(true);
    expect(await canOpenFile(client, "certificates", URL_)).toBe(false);
    setUp({ enrollment: { certificateIssued: false } });
    expect(await canOpenFile(student, "certificates", URL_)).toBe(false);
  });

  it("opens certificates of the teacher's own students only", async () => {
    vi.mocked(academy.getAcademyEnrollments).mockResolvedValue([{ ...enrollment, teacherId: "other" }] as never);
    expect(await canOpenFile(user("teacher"), "certificates", URL_)).toBe(false);
    vi.mocked(academy.getAcademyEnrollments).mockResolvedValue([{ ...enrollment, teacherId: "u" }] as never);
    expect(await canOpenFile(user("teacher"), "certificates", URL_)).toBe(true);
  });

  it("opens lessons of the courses the teacher was given only", async () => {
    vi.mocked(academy.getAcademyCourses).mockResolvedValue([{ id: "k1", modules: [{ lessons: [lesson] }] }] as never);
    vi.mocked(getCourseIdsTaughtBy).mockResolvedValue(new Set(["k2"]));
    expect(await canOpenFile(user("teacher"), "lesson-materials", URL_)).toBe(false);
    vi.mocked(getCourseIdsTaughtBy).mockResolvedValue(new Set(["k1"]));
    expect(await canOpenFile(user("teacher"), "lesson-materials", URL_)).toBe(true);
  });

  it("opens a lesson only when enrolled, paid and open", async () => {
    expect(await canOpenFile(student, "lesson-materials", URL_)).toBe(true);
    expect(await canOpenFile(client, "lesson-materials", URL_)).toBe(false);
    setUp({ enrollment: { feePaid: false } });
    expect(await canOpenFile(student, "lesson-materials", URL_)).toBe(false);
    setUp({ lesson: { availableAt: "2999-01-01T00:00:00.000Z" } });
    expect(await canOpenFile(student, "lesson-materials", URL_)).toBe(false);
    setUp({ lesson: { materialUrl: "https://x/other.pdf" } });
    expect(await canOpenFile(student, "lesson-materials", URL_)).toBe(false);
  });

  it("opens a test's audio only once the test is open, to students who paid", async () => {
    const media = [{ id: "a", kind: "audio", title: "A", url: URL_, fileName: "a.mp3" }];
    const setUpTest = (availableAt: string | null, feePaid = true) => {
      setUp({ enrollment: { feePaid } });
      vi.mocked(academy.getAcademyCourseById).mockResolvedValue({
        id: "k1", selfPacedFeeCents: 1000, classroomFeeCents: 1000, finalExam: null,
        modules: [{ lessons: [], test: { id: "t", title: "T", availableAt, questions: [{ id: "q", media }] } }],
      } as never);
      return canOpenFile(student, "lesson-audio", URL_);
    };
    expect(await setUpTest("2020-01-01T00:00:00.000Z")).toBe(true);
    expect(await setUpTest("2020-01-01T00:00:00.000Z", false)).toBe(false);
    expect(await setUpTest("2999-01-01T00:00:00.000Z")).toBe(false);
    expect(await setUpTest(null)).toBe(false);
  });

  it("opens a lesson's audio by the same rules as its document", async () => {
    const audio = { materialUrl: null, media: [{ id: "a", kind: "audio", title: "A", url: URL_, fileName: "a.mp3" }] };
    setUp({ lesson: audio });
    expect(await canOpenFile(student, "lesson-audio", URL_)).toBe(true);
    expect(await canOpenFile(client, "lesson-audio", URL_)).toBe(false);
    expect(await canOpenFile(user("technician"), "lesson-audio", URL_)).toBe(false);
    setUp({ lesson: audio, enrollment: { feePaid: false } });
    expect(await canOpenFile(student, "lesson-audio", URL_)).toBe(false);
    setUp({ lesson: { ...audio, availableAt: "2999-01-01T00:00:00.000Z" } });
    expect(await canOpenFile(student, "lesson-audio", URL_)).toBe(false);

    const course = { id: "k1", modules: [{ lessons: [{ ...lesson, ...audio }] }] };
    vi.mocked(academy.getAcademyCourses).mockResolvedValue([course] as never);
    vi.mocked(getCourseIdsTaughtBy).mockResolvedValue(new Set(["k2"]));
    expect(await canOpenFile(user("teacher"), "lesson-audio", URL_)).toBe(false);
    vi.mocked(getCourseIdsTaughtBy).mockResolvedValue(new Set(["k1"]));
    expect(await canOpenFile(user("teacher"), "lesson-audio", URL_)).toBe(true);
  });
});
