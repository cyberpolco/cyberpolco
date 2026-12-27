import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@/lib/db/users";

vi.mock("@/lib/db/users", () => ({ getUsers: vi.fn(), saveUser: vi.fn() }));
vi.mock("@/lib/db/academy", () => ({ getAcademyEnrollmentById: vi.fn() }));
vi.mock("@/lib/db/login-ids", () => ({ nextLoginId: vi.fn() }));
vi.mock("@/lib/email/templates", () => ({ renderTemplate: vi.fn(async () => ({ subject: "s", html: "h" })) }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));

const { getUsers, saveUser } = await import("@/lib/db/users");
const { getAcademyEnrollmentById } = await import("@/lib/db/academy");
const { nextLoginId } = await import("@/lib/db/login-ids");
const { sendEmail } = await import("@/lib/email");
const { migrateStudentLoginIds } = await import("./login-migration");

function user(overrides: Partial<User>): User {
  return {
    id: "u",
    email: "x@example.com",
    passwordHash: "hash",
    role: "viewer",
    name: null,
    mustChangePassword: false,
    createdAt: "2025-03-01T00:00:00.000Z",
    createdBy: null,
    lastLoginAt: null,
    viewerType: "academy_student",
    linkedId: "enr-1",
    phone: null,
    phoneUpdatedAt: null,
    momoPhone: null,
    smsPhone: null,
    whatsappPhone: null,
    sessionVersion: 1,
    ...overrides,
  };
}

describe("migrateStudentLoginIds", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    let n = 0;
    vi.mocked(nextLoginId).mockImplementation(async (_kind, year) => `cpcac${String(++n).padStart(3, "0")}${year! % 100}@cyberpolco.com`);
    vi.mocked(getAcademyEnrollmentById).mockResolvedValue({ studentName: "Ada Mbuyi", email: "ada@example.com" } as never);
  });

  it("gives only students without a cpcac ID one, oldest first, numbered in the year they joined, keeping the password", async () => {
    vi.mocked(getUsers).mockResolvedValue([
      user({ id: "late", createdAt: "2026-02-01T00:00:00.000Z" }),
      user({ id: "early", createdAt: "2025-03-01T00:00:00.000Z" }),
      user({ id: "done", email: "cpcac00726@cyberpolco.com" }),
      user({ id: "staff", role: "super_admin", viewerType: null, linkedId: null }),
      user({ id: "client", viewerType: "starlink_client" }),
    ]);

    expect(await migrateStudentLoginIds()).toEqual({ migrated: 2, notEmailed: [] });
    expect(nextLoginId).toHaveBeenNthCalledWith(1, "ac", 2025);
    expect(nextLoginId).toHaveBeenNthCalledWith(2, "ac", 2026);
    expect(vi.mocked(saveUser).mock.calls.map(([u]) => [u.id, u.email, u.passwordHash])).toEqual([
      ["early", "cpcac00125@cyberpolco.com", "hash"],
      ["late", "cpcac00226@cyberpolco.com", "hash"],
    ]);
    expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({ to: "ada@example.com" }));
  });

  it("keeps the new ID and reports it when the email can't be sent", async () => {
    vi.mocked(getUsers).mockResolvedValue([user({ id: "a" })]);
    vi.mocked(sendEmail).mockRejectedValueOnce(new Error("Resend down"));

    expect(await migrateStudentLoginIds()).toEqual({ migrated: 1, notEmailed: ["cpcac00125@cyberpolco.com"] });
    expect(saveUser).toHaveBeenCalled();
  });
});
