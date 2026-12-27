import { describe, expect, it } from "vitest";
import { courseSlug, freeSlug, typedSlug } from "./course-slug";

describe("course slugs", () => {
  it("makes a slug from a title, accents included", () => {
    expect(courseSlug("Cybersécurité pour tous !")).toBe("cybersecurite-pour-tous");
    expect(courseSlug("  English A1: Beginner's ")).toBe("english-a1-beginner-s");
    expect(courseSlug("!!!")).toBe("");
  });

  it("lets someone type a dash before the next word", () => {
    expect(typedSlug("english-")).toBe("english-");
  });

  it("numbers a slug another course has", () => {
    expect(freeSlug("a1", new Set())).toBe("a1");
    expect(freeSlug("a1", new Set(["a1", "a1-2"]))).toBe("a1-3");
    expect(freeSlug("", new Set())).toBe("course");
  });
});
