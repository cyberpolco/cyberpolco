import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-real-ip": "1.2.3.4" }) }));
vi.mock("@/lib/db/activity-log", () => ({ addActivity: vi.fn() }));

const { addActivity } = await import("@/lib/db/activity-log");
const { logActivity } = await import("./log");
const { isActivityAction } = await import("./actions");

const actor = { userId: "u1", email: "admin@example.com", role: "super_admin" as const };

describe("logActivity", () => {
  beforeEach(() => {
    vi.mocked(addActivity).mockReset();
  });

  it("records who, what, about whom and from where", async () => {
    await logActivity(actor, "user.deleted", { target: "x@example.com", targetId: "u2" });
    expect(addActivity).toHaveBeenCalledWith({
      actorId: "u1",
      actorEmail: "admin@example.com",
      actorRole: "super_admin",
      action: "user.deleted",
      target: "x@example.com",
      targetId: "u2",
      details: null,
      ip: "1.2.3.4",
    });
  });

  it("never fails the action it records", async () => {
    vi.mocked(addActivity).mockRejectedValue(new Error("database down"));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(logActivity(null, "login.failed")).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});

describe("isActivityAction", () => {
  it("accepts only listed actions", () => {
    expect(isActivityAction("user.deleted")).toBe(true);
    expect(isActivityAction("toString")).toBe(false);
  });
});
