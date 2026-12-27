import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";

vi.mock("@/lib/db/users", () => ({ getUserByEmail: vi.fn(), getUserByLinkedId: vi.fn() }));
vi.mock("@/lib/db/academy", () => ({ getEnrollmentByStudentId: vi.fn() }));
vi.mock("@/lib/db/starlink", () => ({ getStarlinkClientByClientId: vi.fn() }));
vi.mock("./login-lockout", () => ({ countLoginAttempt: vi.fn(async () => ({ locked: false, needsCaptcha: false, nextNeedsCaptcha: false })), clearLoginAttempts: vi.fn() }));

const { getUserByEmail, getUserByLinkedId } = await import("@/lib/db/users");
const { getEnrollmentByStudentId } = await import("@/lib/db/academy");
const { getStarlinkClientByClientId } = await import("@/lib/db/starlink");
const { countLoginAttempt, clearLoginAttempts } = await import("./login-lockout");
const { attemptLogin, isValidLoginIdentifier } = await import("./credentials");

const noCaptcha = vi.fn(async () => false);

async function login(identifier: string, password: string) {
  const result = await attemptLogin(identifier, password, "admin", noCaptcha);
  return result.status === "ok" ? result.user : null;
}

const passwordHash = bcrypt.hashSync("correct-horse-battery-staple", 10);

const adminUser = {
  id: "user-1",
  email: "admin@example.com",
  passwordHash,
  role: "super_admin" as const,
  name: null,
  mustChangePassword: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  createdBy: null,
  lastLoginAt: null,
  viewerType: null,
  linkedId: null,
  phone: null,
  phoneUpdatedAt: null,
  momoPhone: null,
  smsPhone: null,
  whatsappPhone: null,
  sessionVersion: 1,
};

const studentUser = { ...adminUser, id: "user-2", role: "viewer" as const, viewerType: "academy_student" as const, linkedId: "enrollment-1" };
const clientUser = { ...adminUser, id: "user-3", role: "viewer" as const, viewerType: "starlink_client" as const, linkedId: "client-1" };

describe("isValidLoginIdentifier", () => {
  it("accepts a well-formed email", () => {
    expect(isValidLoginIdentifier("admin@example.com")).toBe(true);
  });

  it("accepts a well-formed Student ID", () => {
    expect(isValidLoginIdentifier("CPC26J18M003")).toBe(true);
  });

  it("accepts a well-formed Client ID", () => {
    expect(isValidLoginIdentifier("STK-0001")).toBe(true);
  });

  it("rejects garbage that matches none of the formats", () => {
    expect(isValidLoginIdentifier("not-an-identifier")).toBe(false);
  });
});

describe("attemptLogin", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns null for a malformed identifier without touching the DB", async () => {
    const result = await login("not-an-identifier", "whatever");

    expect(result).toBeNull();
    expect(getUserByEmail).not.toHaveBeenCalled();
    expect(getEnrollmentByStudentId).not.toHaveBeenCalled();
    expect(getStarlinkClientByClientId).not.toHaveBeenCalled();
  });

  it("looks up by email when the identifier is a well-formed email", async () => {
    vi.mocked(getUserByEmail).mockResolvedValue(adminUser);

    const result = await login("admin@example.com", "correct-horse-battery-staple");

    expect(result).toEqual(adminUser);
  });

  it("returns null when the email's password doesn't match", async () => {
    vi.mocked(getUserByEmail).mockResolvedValue(adminUser);

    const result = await login("admin@example.com", "wrong-password");

    expect(result).toBeNull();
  });

  it("refuses a student signing in with their Student ID, even with the right password", async () => {
    vi.mocked(getEnrollmentByStudentId).mockResolvedValue({ id: "enrollment-1" } as never);
    vi.mocked(getUserByLinkedId).mockResolvedValue({ ...studentUser, email: "cpcac00126@cyberpolco.com" });

    expect(await login("CPC26J18M003", "correct-horse-battery-staple")).toBeNull();
  });

  it("signs a student in with their cpcac login ID, in any letter case", async () => {
    const student = { ...studentUser, email: "cpcac00126@cyberpolco.com" };
    vi.mocked(getUserByEmail).mockResolvedValue(student);

    expect(await login("CPCAC00126@cyberpolco.com", "correct-horse-battery-staple")).toEqual(student);
  });

  it("refuses a student who hasn't been given a cpcac login ID yet", async () => {
    vi.mocked(getUserByEmail).mockResolvedValue({ ...studentUser, email: "ada@example.com" });

    expect(await login("ada@example.com", "correct-horse-battery-staple")).toBeNull();
  });

  it("returns null for a well-formed Student ID with no matching enrollment", async () => {
    vi.mocked(getEnrollmentByStudentId).mockResolvedValue(undefined);

    const result = await login("CPC26J18M003", "whatever");

    expect(result).toBeNull();
    expect(getUserByLinkedId).not.toHaveBeenCalled();
  });

  it("resolves a Client ID through the client's linked user", async () => {
    vi.mocked(getStarlinkClientByClientId).mockResolvedValue({ id: "client-1" } as never);
    vi.mocked(getUserByLinkedId).mockResolvedValue(clientUser);

    const result = await login("STK-0001", "correct-horse-battery-staple");

    expect(getStarlinkClientByClientId).toHaveBeenCalledWith("STK-0001");
    expect(getUserByLinkedId).toHaveBeenCalledWith("starlink_client", "client-1");
    expect(result).toEqual(clientUser);
  });

  it("returns null for a well-formed Client ID with no matching client", async () => {
    vi.mocked(getStarlinkClientByClientId).mockResolvedValue(undefined);

    const result = await login("STK-0001", "whatever");

    expect(result).toBeNull();
    expect(getUserByLinkedId).not.toHaveBeenCalled();
  });

  it("refuses even the right password while the account is locked", async () => {
    vi.mocked(getUserByEmail).mockResolvedValue(adminUser);
    vi.mocked(countLoginAttempt).mockResolvedValueOnce({ locked: true, needsCaptcha: true, nextNeedsCaptcha: true });

    expect(await attemptLogin("admin@example.com", "correct-horse-battery-staple", "admin", noCaptcha)).toEqual({ status: "locked", account: adminUser });
    expect(clearLoginAttempts).not.toHaveBeenCalled();
  });

  it("counts by account, and clears the count only after a correct login", async () => {
    vi.mocked(getUserByEmail).mockResolvedValue(adminUser);

    await login("admin@example.com", "wrong-password");
    expect(countLoginAttempt).toHaveBeenCalledWith("user-1", "admin@example.com");
    expect(clearLoginAttempts).not.toHaveBeenCalled();

    await login("admin@example.com", "correct-horse-battery-staple");
    expect(clearLoginAttempts).toHaveBeenCalledWith("user-1");
  });

  it("counts attempts on accounts that don't exist too", async () => {
    vi.mocked(getUserByEmail).mockResolvedValue(undefined);

    expect(await attemptLogin("ghost@example.com", "whatever", "admin", noCaptcha)).toEqual({ status: "invalid", showCaptcha: false });
    expect(countLoginAttempt).toHaveBeenCalledWith(undefined, "ghost@example.com");
  });

  it("doesn't ask for a CAPTCHA on a normal login", async () => {
    vi.mocked(getUserByEmail).mockResolvedValue(adminUser);

    expect(await login("admin@example.com", "correct-horse-battery-staple")).toEqual(adminUser);
    expect(noCaptcha).not.toHaveBeenCalled();
  });

  it("needs a passed CAPTCHA, not just the right password, after several failures", async () => {
    vi.mocked(getUserByEmail).mockResolvedValue(adminUser);
    vi.mocked(countLoginAttempt).mockResolvedValue({ locked: false, needsCaptcha: true, nextNeedsCaptcha: true });

    const attempt = (passed: boolean, password = "correct-horse-battery-staple") =>
      attemptLogin("admin@example.com", password, "admin", async () => passed);
    expect(await attempt(false)).toEqual({ status: "captcha" });
    expect(await attempt(true, "wrong-password")).toEqual({ status: "invalid", showCaptcha: true, account: adminUser });
    expect(await attempt(true)).toEqual({ status: "ok", user: adminUser });
  });

  describe("with a staff and a client account on one email", () => {
    const email = "ada@example.com";
    const teacher = { ...adminUser, id: "t1", role: "teacher" as const, email, passwordHash: bcrypt.hashSync("teacher-password", 4) };
    const client = { ...clientUser, id: "c1", email, passwordHash: bcrypt.hashSync("client-password", 4) };
    const attempt = (tab: "admin" | "client", password: string) => attemptLogin(email, password, tab, noCaptcha);

    beforeEach(() => {
      vi.mocked(countLoginAttempt).mockResolvedValue({ locked: false, needsCaptcha: false, nextNeedsCaptcha: false });
      vi.mocked(getUserByEmail).mockImplementation(async (_, side) => (side === "staff" ? teacher : client));
    });

    it("opens the one the tab stands for", async () => {
      expect(await attempt("admin", "teacher-password")).toEqual({ status: "ok", user: teacher });
      expect(await attempt("client", "client-password")).toEqual({ status: "ok", user: client });
    });

    it("never opens one with the other's password", async () => {
      expect((await attempt("admin", "client-password")).status).toBe("invalid");
      expect((await attempt("client", "teacher-password")).status).toBe("invalid");
    });

    it("finds the only account from either tab, so the page can point to the right one", async () => {
      vi.mocked(getUserByEmail).mockImplementation(async (_, side) => (side === "staff" ? teacher : undefined));
      expect(await attempt("client", "teacher-password")).toEqual({ status: "ok", user: teacher });
    });
  });
});
