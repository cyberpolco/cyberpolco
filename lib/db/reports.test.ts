import { expect, it, vi } from "vitest";
import { drizzle } from "drizzle-orm/pg-proxy";

const queries: { sql: string; params: unknown[] }[] = [];
vi.mock("@/lib/db/client", () => ({
  db: drizzle(async (sql, params) => {
    queries.push({ sql, params });
    return { rows: [] };
  }),
}));

const { countNewReports, getReports, updateReport } = await import("./reports");
const { reporterTypesFor } = await import("@/lib/reports/rules");

it("keeps student reports out of every query a technician runs", async () => {
  const types = reporterTypesFor("technician");
  await getReports(types);
  await countNewReports(types).catch(() => {}); // no row in this fake database
  await updateReport("r1", types, { answer: "", staffNote: "", status: "resolved", by: "t1" });

  expect(queries).toHaveLength(3);
  for (const { sql, params } of queries) {
    expect(sql).toMatch(/where .*"reporter_type" in \(/);
    expect(params).toContain("client");
    expect(params).not.toContain("student");
  }
});

it("asks nothing for roles without reports", async () => {
  queries.length = 0;
  const types = reporterTypesFor("teacher");
  expect([await getReports(types), await countNewReports(types)]).toEqual([[], 0]);
  expect(await updateReport("r1", types, { answer: "", staffNote: "", by: "t1" })).toBeUndefined();
  expect(queries).toHaveLength(0);
});
