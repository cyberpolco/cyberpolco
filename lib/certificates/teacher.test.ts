import { describe, expect, it } from "vitest";
import { sharedTeacherId } from "./teacher";

describe("sharedTeacherId", () => {
  const taughtBy = (...ids: (string | null)[]) => sharedTeacherId(ids.map((teacherId) => ({ teacherId })));

  it("carries over the learner's only teacher", () => {
    expect(taughtBy("t1", "t1", null)).toBe("t1");
  });

  it("assigns nobody when there is none, or more than one", () => {
    expect(taughtBy()).toBeNull();
    expect(taughtBy(null)).toBeNull();
    expect(taughtBy("t1", "t2")).toBeNull();
  });
});
