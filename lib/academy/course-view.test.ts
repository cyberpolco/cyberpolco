import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not found");
  },
}));
vi.mock("@/lib/auth/rbac", () => ({ requireRole: vi.fn(async () => ({ userId: "t1", role: "teacher" })) }));
vi.mock("@/lib/academy/teacher-access", () => ({ canOpenCourse: vi.fn() }));
vi.mock("@/lib/db/academy", () => ({ getAcademyCourseBySlugOrId: vi.fn(async (id: string) => (id === "c1" ? { id } : undefined)) }));

const { canOpenCourse } = await import("@/lib/academy/teacher-access");
const { requireRole } = await import("@/lib/auth/rbac");
const { courseSteps, requireCourseView } = await import("./course-view");

describe("requireCourseView", () => {
  beforeEach(() => vi.mocked(canOpenCourse).mockReset());

  it("opens a course the teacher was given", async () => {
    vi.mocked(canOpenCourse).mockResolvedValue(true);
    expect((await requireCourseView("c1")).id).toBe("c1");
    expect(requireRole).toHaveBeenCalledWith(["super_admin", "teacher"]);
  });

  it("refuses other courses and unknown ones", async () => {
    vi.mocked(canOpenCourse).mockResolvedValue(false);
    await expect(requireCourseView("c1")).rejects.toThrow("not found");
    vi.mocked(canOpenCourse).mockResolvedValue(true);
    await expect(requireCourseView("gone")).rejects.toThrow("not found");
  });
});

describe("courseSteps", () => {
  it("follows the learner's order: lessons, module test, next module, final exam", () => {
    const lesson = (id: string) => ({ id, title: id, description: "", materialUrl: null, materialFileName: null });
    const quiz = (id: string) => ({ id, title: id, availableAt: null, questions: [] });
    const steps = courseSteps({
      slug: "english-a1",
      modules: [
        { id: "m1", title: "", lessons: [lesson("l1"), lesson("l2")], test: quiz("q1") },
        { id: "m2", title: "", lessons: [lesson("l3")], test: null },
      ],
      finalExam: quiz("exam"),
    });
    expect(steps.map((s) => s.id)).toEqual(["l1", "l2", "q1", "l3", "exam"]);
    expect(steps[2]).toMatchObject({ kind: "test", href: "/admin/academy/courses/english-a1/view/quiz/q1" });
  });
});
