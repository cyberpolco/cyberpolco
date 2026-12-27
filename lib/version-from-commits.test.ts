import { describe, expect, it } from "vitest";
import { bumpFor, versionFrom } from "./version-from-commits.mjs";

describe("bumpFor", () => {
  it("reads the label", () => {
    expect(bumpFor("feat!: Portal: new sign-in")).toBe("major");
    expect(bumpFor("feat: Portal menu: submenus")).toBe("minor");
    expect(bumpFor("fix(emails): bar colours")).toBe("patch");
    expect(bumpFor("chore: tests")).toBe("none");
  });

  it("finds no label in an ordinary message", () => {
    expect(bumpFor("Portal menu: submenus")).toBeNull();
    expect(bumpFor("feature: submenus")).toBeNull();
  });
});

describe("versionFrom", () => {
  it("raises the right number and resets the ones after it", () => {
    expect(versionFrom(["fix: a", "fix: b"], "0.2.0")).toBe("0.2.2");
    expect(versionFrom(["fix: a", "feat: b"], "0.2.0")).toBe("0.3.0");
    expect(versionFrom(["feat: a", "fix: b", "feat!: c"], "0.2.0")).toBe("1.0.0");
  });

  it("ignores chores and unlabelled commits", () => {
    expect(versionFrom(["chore: a", "Portal menu: b"], "0.2.0")).toBe("0.2.0");
  });
});
