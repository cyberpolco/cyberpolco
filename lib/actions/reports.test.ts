import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  createReport: vi.fn(),
  countOpenReportsBy: vi.fn(),
  updateReport: vi.fn(),
  deleteReport: vi.fn(),
}));
const session = vi.hoisted(() => ({ current: {} as { userId: string; role: string } }));
const getOwnReporter = vi.hoisted(() => vi.fn());
const checkRateLimit = vi.hoisted(() => vi.fn());
const notifyStaffOfReport = vi.hoisted(() => vi.fn());
const logActivity = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db/reports", () => db);
vi.mock("@/lib/reports/reporter", () => ({ getOwnReporter }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit }));
vi.mock("@/lib/notifications/notify-report", () => ({ notifyStaffOfReport }));
vi.mock("@/lib/activity/log", () => ({ logActivity }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/rbac", () => ({
  requireRole: async (roles: string[]) => {
    if (!roles.includes(session.current.role)) throw new Error("refused");
    return session.current;
  },
}));

import { deleteReportAction, sendReportAction, updateReportAction } from "./reports";

const form = (values: Record<string, string>) => {
  const f = new FormData();
  Object.entries(values).forEach(([k, v]) => f.set(k, v));
  return f;
};
const good = { category: "connection", subjectId: "k1", message: "No internet\r\nsince Monday" };

beforeEach(() => {
  vi.clearAllMocks();
  session.current = { userId: "u1", role: "viewer" };
  getOwnReporter.mockResolvedValue({
    type: "client", id: "c1", code: "STK-0001", name: "Ada", subjects: [{ id: "k1", name: "HQ", nameFr: "HQ" }],
  });
  db.countOpenReportsBy.mockResolvedValue(0);
  checkRateLimit.mockResolvedValue({ success: true });
});

describe("sendReportAction", () => {
  it("saves it under the signed-in person, whatever the form says", async () => {
    expect(await sendReportAction(form({ ...good, reporterId: "c2", status: "resolved" }))).toEqual({ error: null });
    expect(db.createReport).toHaveBeenCalledExactlyOnceWith({
      id: expect.any(String), reporterType: "client", reporterId: "c1",
      subjectId: "k1", subjectName: "HQ", category: "connection", message: "No internet\nsince Monday",
    });
    expect(notifyStaffOfReport).toHaveBeenCalledOnce();
  });

  it("refuses someone else's kit", async () => {
    expect(await sendReportAction(form({ ...good, subjectId: "k9" }))).toEqual({ error: "subject" });
    expect(db.createReport).not.toHaveBeenCalled();
  });

  it("stops at 5 unresolved reports, and at 5 an hour", async () => {
    db.countOpenReportsBy.mockResolvedValue(5);
    expect(await sendReportAction(form(good))).toEqual({ error: "tooMany" });
    db.countOpenReportsBy.mockResolvedValue(4);
    checkRateLimit.mockResolvedValue({ success: false });
    expect(await sendReportAction(form(good))).toEqual({ error: "tooFast" });
    expect(db.createReport).not.toHaveBeenCalled();
  });

  it("still succeeds when the alert fails", async () => {
    notifyStaffOfReport.mockRejectedValue(new Error("down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await sendReportAction(form(good))).toEqual({ error: null });
  });
});

describe("staff actions", () => {
  it("lets a technician change clients' reports only", async () => {
    session.current = { userId: "t1", role: "technician" };
    db.updateReport.mockResolvedValue(undefined);
    await updateReportAction(form({ id: "r1", answer: "Tuesday", staffNote: "", status: "resolved" }));
    expect(db.updateReport).toHaveBeenCalledWith("r1", ["client"], { answer: "Tuesday", staffNote: "", status: "resolved", by: "t1" });
    // Nothing matched: nothing happened.
    expect(logActivity).not.toHaveBeenCalled();
  });

  it("saves the texts alone, ignoring an unknown status", async () => {
    session.current = { userId: "a1", role: "super_admin" };
    db.updateReport.mockResolvedValue({ id: "r1" });
    await updateReportAction(form({ id: "r1", answer: "", staffNote: "Called", status: "bogus" }));
    expect(db.updateReport).toHaveBeenCalledWith("r1", ["student", "client"], { answer: "", staffNote: "Called", status: undefined, by: "a1" });
    expect(logActivity).not.toHaveBeenCalled();
  });

  it("lets only super admins delete, and keeps others out", async () => {
    session.current = { userId: "t1", role: "technician" };
    await expect(deleteReportAction(form({ id: "r1" }))).rejects.toThrow("refused");
    session.current = { userId: "u1", role: "viewer" };
    await expect(updateReportAction(form({ id: "r1" }))).rejects.toThrow("refused");
    expect(db.deleteReport).not.toHaveBeenCalled();
  });
});
