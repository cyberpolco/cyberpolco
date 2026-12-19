import { describe, expect, it } from "vitest";
import {
  computeStarlinkStats,
  countOpenHelpRequests,
  daysUntilNextRenewal,
  type StarlinkClient,
  type StarlinkSite,
} from "./starlink";

function makeSite(overrides: Partial<StarlinkSite> = {}): StarlinkSite {
  return {
    id: "site-1",
    siteName: "HQ",
    subscriptionType: "business",
    dishType: "standard",
    installationStatus: "pending",
    kitOrderRef: "KIT404628363H4F",
    kitClientId: "STK260001S18RE",
    kitEmail: "kit@example.com",
    kitAcquisitionType: "acquired",
    deliveryDate: null,
    deploymentStatus: "not_deployed",
    wifiPassword: "hunter2",
    accountPassword: "hunter3",
    paymentStatus: "pending",
    subscriptionStartDate: null,
    helpRequestedAt: null,
    ...overrides,
  };
}

function makeClient(sites: StarlinkSite[], overrides: Partial<StarlinkClient> = {}): StarlinkClient {
  return {
    id: "client-1",
    clientId: "STK-0001",
    address: "",
    locale: "fr",
    name: "Acme Corp",
    email: "ops@acme.example",
    phone: "+264 81 000 0000",
    sites,
    createdAt: "2026-01-01T00:00:00.000Z",
    createdBy: null,
    ...overrides,
  };
}

describe("computeStarlinkStats", () => {
  it("returns all-zero stats with no clients", () => {
    const stats = computeStarlinkStats([]);
    expect(stats.totalClients).toBe(0);
    expect(stats.totalSites).toBe(0);
    expect(stats.paymentBreakdown).toEqual({ paid: 0, pending: 0, overdue: 0 });
  });

  it("counts clients and sites across multiple clients", () => {
    const clients = [
      makeClient([makeSite({ id: "s1" }), makeSite({ id: "s2" })], { id: "c1" }),
      makeClient([makeSite({ id: "s3" })], { id: "c2" }),
    ];

    const stats = computeStarlinkStats(clients);
    expect(stats.totalClients).toBe(2);
    expect(stats.totalSites).toBe(3);
  });

  it("breaks down payment status across all sites", () => {
    const clients = [
      makeClient([
        makeSite({ id: "s1", paymentStatus: "paid" }),
        makeSite({ id: "s2", paymentStatus: "paid" }),
        makeSite({ id: "s3", paymentStatus: "pending" }),
        makeSite({ id: "s4", paymentStatus: "overdue" }),
      ]),
    ];

    expect(computeStarlinkStats(clients).paymentBreakdown).toEqual({ paid: 2, pending: 1, overdue: 1 });
  });

  it("breaks down installation status in pipeline order, including zero-count stages", () => {
    const clients = [
      makeClient([
        makeSite({ id: "s1", installationStatus: "completed" }),
        makeSite({ id: "s2", installationStatus: "completed" }),
        makeSite({ id: "s3", installationStatus: "pending" }),
      ]),
    ];

    expect(computeStarlinkStats(clients).installationByStatus).toEqual([
      { label: "Pending", value: 1 },
      { label: "Scheduled", value: 0 },
      { label: "In progress", value: 0 },
      { label: "Completed", value: 2 },
    ]);
  });

  it("breaks down deployment status and subscription type", () => {
    const clients = [
      makeClient([
        makeSite({ id: "s1", deploymentStatus: "active", subscriptionType: "250gb" }),
        makeSite({ id: "s2", deploymentStatus: "suspended", subscriptionType: "residential" }),
      ]),
    ];

    const stats = computeStarlinkStats(clients);

    expect(stats.deploymentByStatus).toEqual([
      { label: "Not deployed", value: 0 },
      { label: "Deployed", value: 0 },
      { label: "Active", value: 1 },
      { label: "Suspended", value: 1 },
    ]);
    expect(stats.subscriptionByType).toEqual([
      { label: "Residential", value: 1 },
      { label: "Business", value: 0 },
      { label: "Roam", value: 0 },
      { label: "250GB", value: 1 },
    ]);
  });
});

describe("daysUntilNextRenewal", () => {
  const start = "2026-01-01T12:00:00.000Z";
  const dayOffset = (days: number) => new Date(Date.parse(start) + days * 24 * 60 * 60 * 1000);

  it("returns 30 on the start date itself", () => {
    expect(daysUntilNextRenewal(start, dayOffset(0))).toBe(30);
  });

  it("hits exactly 7 at day 23 of the first cycle", () => {
    expect(daysUntilNextRenewal(start, dayOffset(23))).toBe(7);
  });

  it("resets to 30 at the start of the next cycle (day 30)", () => {
    expect(daysUntilNextRenewal(start, dayOffset(30))).toBe(30);
  });

  it("hits exactly 7 again at day 23 of the second cycle (day 53)", () => {
    expect(daysUntilNextRenewal(start, dayOffset(53))).toBe(7);
  });

  it("returns null before the subscription has started", () => {
    expect(daysUntilNextRenewal(start, dayOffset(-1))).toBeNull();
  });
});

describe("countOpenHelpRequests", () => {
  it("counts sites, not clients — one client with 2 requesting sites counts as 2", () => {
    const client = makeClient([
      makeSite({ id: "site-1", helpRequestedAt: "2026-01-01T00:00:00.000Z" }),
      makeSite({ id: "site-2", helpRequestedAt: "2026-01-02T00:00:00.000Z" }),
    ]);
    expect(countOpenHelpRequests([client])).toBe(2);
  });

  it("sums across multiple clients", () => {
    const a = makeClient([makeSite({ id: "site-1", helpRequestedAt: "2026-01-01T00:00:00.000Z" })]);
    const b = makeClient([makeSite({ id: "site-2", helpRequestedAt: "2026-01-02T00:00:00.000Z" })], {
      id: "client-2",
    });
    expect(countOpenHelpRequests([a, b])).toBe(2);
  });

  it("ignores sites with no open request", () => {
    const client = makeClient([makeSite({ id: "site-1", helpRequestedAt: null })]);
    expect(countOpenHelpRequests([client])).toBe(0);
  });

  it("returns 0 for no clients", () => {
    expect(countOpenHelpRequests([])).toBe(0);
  });
});
