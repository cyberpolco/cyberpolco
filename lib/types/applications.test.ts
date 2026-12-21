import { describe, expect, it } from "vitest";
import { isValidStageTransition, type Stage } from "./applications";

describe("isValidStageTransition", () => {
  it("allows each forward stage to advance one step at a time", () => {
    expect(isValidStageTransition("new", "reviewing")).toBe(true);
    expect(isValidStageTransition("reviewing", "interview")).toBe(true);
    expect(isValidStageTransition("interview", "offer")).toBe(true);
    expect(isValidStageTransition("offer", "hired")).toBe(true);
  });

  it("blocks skipping a stage forward", () => {
    expect(isValidStageTransition("new", "interview")).toBe(false);
    expect(isValidStageTransition("new", "offer")).toBe(false);
    expect(isValidStageTransition("reviewing", "offer")).toBe(false);
    expect(isValidStageTransition("reviewing", "hired")).toBe(false);
  });

  it("blocks any backward move", () => {
    expect(isValidStageTransition("offer", "interview")).toBe(false);
    expect(isValidStageTransition("interview", "reviewing")).toBe(false);
    expect(isValidStageTransition("hired", "offer")).toBe(false);
  });

  it("allows moving to rejected from any non-terminal stage", () => {
    const nonTerminal: Stage[] = ["new", "reviewing", "interview", "offer"];
    for (const stage of nonTerminal) {
      expect(isValidStageTransition(stage, "rejected")).toBe(true);
    }
  });

  it("treats hired and rejected as terminal for everyone but a super admin", () => {
    const allStages: Stage[] = ["new", "reviewing", "interview", "offer", "hired", "rejected"];
    for (const from of ["hired", "rejected"] as Stage[]) {
      for (const target of allStages) {
        expect(isValidStageTransition(from, target)).toBe(false);
      }
    }
  });

  it("lets a super admin reopen hired or rejected back to new, but nowhere else", () => {
    expect(isValidStageTransition("hired", "new", { canReopen: true })).toBe(true);
    expect(isValidStageTransition("rejected", "new", { canReopen: true })).toBe(true);
    const otherStages: Stage[] = ["reviewing", "interview", "offer"];
    for (const from of ["hired", "rejected"] as Stage[]) {
      for (const target of otherStages) {
        expect(isValidStageTransition(from, target, { canReopen: true })).toBe(false);
      }
    }
    expect(isValidStageTransition("hired", "rejected", { canReopen: true })).toBe(false);
    expect(isValidStageTransition("rejected", "hired", { canReopen: true })).toBe(false);
  });

  it("lets only a super admin move interview back to new", () => {
    expect(isValidStageTransition("interview", "new", { canReopen: true })).toBe(true);
    expect(isValidStageTransition("interview", "new")).toBe(false);
    expect(isValidStageTransition("interview", "reviewing", { canReopen: true })).toBe(false);
  });

  it("does not let canReopen unlock other backward moves", () => {
    expect(isValidStageTransition("offer", "new", { canReopen: true })).toBe(false);
    expect(isValidStageTransition("reviewing", "new", { canReopen: true })).toBe(false);
  });

  it("does not consider staying on the same stage a valid transition", () => {
    expect(isValidStageTransition("new", "new")).toBe(false);
  });
});
