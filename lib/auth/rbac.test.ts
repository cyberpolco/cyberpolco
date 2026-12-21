import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.ADMIN_SESSION_SECRET = "test-secret";

let cookie: string | undefined;
const deleteCookie = vi.fn();
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie ? { value: cookie } : undefined), delete: deleteCookie }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
vi.mock("@/lib/db/users", () => ({ getSessionAccount: vi.fn() }));

const { getSessionAccount } = await import("@/lib/db/users");
const { createSessionToken } = await import("./session");
const { getSession, requireRole } = await import("./rbac");

const account = {
  id: "u1",
  email: "admin@example.com",
  role: "super_admin" as const,
  mustChangePassword: false,
  viewerType: null,
  linkedId: null,
  sessionVersion: 3,
};
const payload = { userId: "u1", email: account.email, role: account.role, mustChangePassword: false, sessionVersion: 3 };

describe("getSession", () => {
  beforeEach(() => {
    vi.mocked(getSessionAccount).mockReset().mockResolvedValue(account);
    cookie = createSessionToken(payload);
  });

  it("accepts a cookie carrying the account's current session version", async () => {
    expect(await getSession()).toMatchObject({ userId: "u1", role: "super_admin", sessionVersion: 3 });
  });

  it("rejects a cookie from before the sessions were ended", async () => {
    vi.mocked(getSessionAccount).mockResolvedValue({ ...account, sessionVersion: 4 });
    expect(await getSession()).toBeNull();

    // In an action the cookie can be cleared on the spot...
    await expect(requireRole(["super_admin"])).rejects.toThrow("redirect /admin/login?ended=1");
    expect(deleteCookie).toHaveBeenCalledWith("cp_admin_session");

    // ...but not while rendering a page.
    deleteCookie.mockImplementationOnce(() => {
      throw new Error("Cookies can only be modified in a Server Action or Route Handler.");
    });
    await expect(requireRole(["super_admin"])).rejects.toThrow("redirect /admin/session-ended");
  });

  it("rejects a deleted account and a cookie with no session version", async () => {
    vi.mocked(getSessionAccount).mockResolvedValue(undefined);
    expect(await getSession()).toBeNull();

    vi.mocked(getSessionAccount).mockResolvedValue(account);
    cookie = createSessionToken({ ...payload, sessionVersion: undefined as unknown as number });
    expect(await getSession()).toBeNull();
  });

  it("uses the account's role, not the one in the cookie", async () => {
    vi.mocked(getSessionAccount).mockResolvedValue({ ...account, role: "teacher" });
    await expect(requireRole(["super_admin"])).rejects.toThrow("redirect /admin/dashboard");
  });

  it("never looks up an account for a missing or forged cookie", async () => {
    cookie = undefined;
    expect(await getSession()).toBeNull();
    cookie = "forged.token";
    expect(await getSession()).toBeNull();
    expect(getSessionAccount).not.toHaveBeenCalled();
  });
});
