import { vi } from "vitest";

// Most failure paths report themselves; without this, every test covering
// one would try to reach the database. report.test.ts unmocks it.
vi.mock("@/lib/problems/report", () => ({ reportProblem: vi.fn() }));
