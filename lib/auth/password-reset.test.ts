import { beforeEach, describe, expect, it, vi } from "vitest";

const email = "ada@example.com";
const user = (id: string, role: string, viewerType: string | null, linkedId: string | null, login = email) => ({
  id, email: login, role, viewerType, linkedId, name: null,
});
const teacher = user("t1", "teacher", null, null);
const client = user("c1", "viewer", "starlink_client", "client-1");
const student = user("s1", "viewer", "academy_student", "e1", "cpcac00126@cyberpolco.com");

vi.mock("@/lib/db/users", () => ({
  getUserByEmail: vi.fn(),
  getUserByLinkedId: vi.fn(async (type: string) => (type === "academy_student" ? student : client)),
}));
const enrollment = { id: "e1", studentId: "S1", studentName: "Ada", email };
vi.mock("@/lib/db/academy", () => ({
  getAcademyEnrollments: async () => [enrollment],
  getAcademyEnrollmentById: async () => enrollment,
  getEnrollmentByStudentId: async () => enrollment,
}));
vi.mock("@/lib/db/starlink", () => ({
  getStarlinkClients: async () => [{ id: "client-1", email }],
  getStarlinkClientById: async () => ({ id: "client-1", name: "Ada", email }),
}));
vi.mock("./login-lockout", () => ({}));
vi.mock("@/lib/db/password-resets", () => ({ createPasswordResetToken: vi.fn(async () => "token") }));
vi.mock("@/lib/email/templates", () => ({ renderTemplate: async () => ({ subject: "", html: "" }) }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));
vi.mock("@/lib/activity/log", () => ({ logActivity: vi.fn() }));

const { getUserByEmail } = await import("@/lib/db/users");
const { createPasswordResetToken } = await import("@/lib/db/password-resets");
const { requestPasswordReset } = await import("./password-reset");

async function resetsFor(tab: "admin" | "client" | "student") {
  vi.mocked(createPasswordResetToken).mockClear();
  await requestPasswordReset(email, tab);
  return vi.mocked(createPasswordResetToken).mock.calls.map(([id]) => id);
}

describe("requestPasswordReset", () => {
  beforeEach(() => {
    vi.mocked(getUserByEmail).mockImplementation(async (_, side) => (side === "staff" ? teacher : client) as never);
  });

  it("resets only the account of the tab it was asked from", async () => {
    expect(await resetsFor("admin")).toEqual(["t1"]);
    expect(await resetsFor("client")).toEqual(["c1"]);
    expect(await resetsFor("student")).toEqual(["s1"]);
  });

  it("still helps someone who asked from the wrong tab", async () => {
    vi.mocked(getUserByEmail).mockResolvedValue(undefined);
    expect(await resetsFor("admin")).toEqual(["s1", "c1"]);
  });
});
