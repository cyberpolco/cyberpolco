import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import * as applications from "@/lib/db/academy-applications";
import * as donations from "@/lib/db/donations";
import * as activity from "@/lib/db/activity-log";
import * as files from "@/lib/files/move-to-private";
import * as passwords from "@/lib/db/starlink-passwords";
import { GET } from "./route";

const call = (authorization?: string) =>
  GET(new NextRequest("http://localhost/api/cron/x", { headers: authorization ? { authorization } : {} }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("academy application cleanup", () => {
  it("rejects callers without the secret, and everyone when it isn't configured", async () => {
    const run = vi.spyOn(applications, "deleteAbandonedApplications").mockResolvedValue(0);
    vi.stubEnv("CRON_SECRET", "s3cret");
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
    vi.stubEnv("CRON_SECRET", undefined);
    expect((await call("Bearer undefined")).status).toBe(401);
    expect(run).not.toHaveBeenCalled();
  });

  it("runs with the secret", async () => {
    vi.spyOn(applications, "deleteAbandonedApplications").mockResolvedValue(2);
    vi.spyOn(donations, "deleteAbandonedDonations").mockResolvedValue(3);
    vi.spyOn(activity, "deleteOldActivity").mockResolvedValue(4);
    vi.spyOn(passwords, "encryptStoredPasswords").mockResolvedValue(5);
    vi.spyOn(files, "moveFilesToPrivateStore").mockResolvedValue({ moved: 6, unused: {} });
    vi.spyOn(files, "findLinksToOriginals").mockResolvedValue({ columnsSearched: 1 });
    vi.stubEnv("CRON_SECRET", "s3cret");
    expect(await (await call("Bearer s3cret")).json()).toEqual({
      ok: true,
      deleted: 2,
      deletedDonations: 3,
      deletedActivity: 4,
      encryptedRecords: 5,
      files: { moved: 6, unused: {} },
    });
  });

  it("only targets unpaid or rejected applications untouched for 6 months", () => {
    const { sql, params } = applications.deleteAbandonedApplicationsQuery(new Date("2026-12-17T00:00:00Z")).toSQL();
    expect(params.slice(0, 4)).toEqual(["pending_payment", "payment_failed", "rejected", "2026-06-17T00:00:00.000Z"]);
    expect(sql).toContain('"student_id" is null');
    expect(sql).toContain('"user_id" is null');
    expect(sql.match(/not exists/g)).toHaveLength(2);
    expect(sql).toMatch(/"pawapay_transactions"\."reference_id" = "academy_applications"\."id"/);
    expect(sql).toMatch(/"receipts"\."reference_id" = "academy_applications"\."id"/);
  });

  it("only deletes unpaid donations older than 30 days with no live payment", () => {
    const { sql, params } = donations.deleteAbandonedDonationsQuery(new Date("2026-12-31T00:00:00Z")).toSQL();
    expect(params).toEqual(["completed", "2026-12-01T00:00:00.000Z", "donation", "FAILED", "REJECTED"]);
    expect(sql).toContain("not exists");
    expect(sql).toMatch(/"pawapay_transactions"\."reference_id" = "donations"\."id"/);
  });
});
