import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/academy", () => ({ getAcademyEnrollments: vi.fn(), getSubmissionsPendingReview: vi.fn() }));
vi.mock("@/lib/db/course-teachers", () => ({ getCourseIdsTaughtBy: vi.fn() }));

const academy = await import("@/lib/db/academy");
const { getCourseIdsTaughtBy } = await import("@/lib/db/course-teachers");
const { canGrade, canOpenCourse, canOpenStudent, getSubmissionsToGrade } = await import("./teacher-access");

const admin = { userId: "a", role: "super_admin" } as const;
const teacher = { userId: "t1", role: "teacher" } as const;
const technician = { userId: "t1", role: "technician" } as const;

const enrollments = [
  { id: "mine", teacherId: "t1", courseId: "k1" },
  { id: "mine-other-course", teacherId: "t1", courseId: "k2" },
  { id: "someone-elses", teacherId: "t2", courseId: "k1" },
  { id: "unassigned", teacherId: null, courseId: "k1" },
];

describe("teacher access", () => {
  beforeEach(() => {
    vi.mocked(getCourseIdsTaughtBy).mockResolvedValue(new Set(["k1"]));
    vi.mocked(academy.getAcademyEnrollments).mockResolvedValue(enrollments as never);
    vi.mocked(academy.getSubmissionsPendingReview).mockResolvedValue(
      enrollments.map((e) => ({ id: `s-${e.id}`, enrollmentId: e.id })) as never
    );
  });

  it("opens only the courses a super admin gave", async () => {
    expect(await canOpenCourse(teacher, "k1")).toBe(true);
    expect(await canOpenCourse(teacher, "k2")).toBe(false);
    expect(await canOpenCourse(admin, "k2")).toBe(true);
    expect(await canOpenCourse(technician, "k1")).toBe(false);
  });

  it("opens only the students assigned to them", () => {
    const visible = (who: Parameters<typeof canOpenStudent>[0]) =>
      enrollments.filter((e) => canOpenStudent(who, e)).map((e) => e.id);
    expect(visible(teacher)).toEqual(["mine", "mine-other-course"]);
    expect(visible(admin)).toHaveLength(4);
    expect(visible(technician)).toEqual([]);
  });

  it("grades only their own students, in their own courses", async () => {
    expect((await getSubmissionsToGrade(teacher)).map((s) => s.id)).toEqual(["s-mine"]);
    expect(await getSubmissionsToGrade(admin)).toHaveLength(4);
    expect(await Promise.all(enrollments.map((e) => canGrade(teacher, e)))).toEqual([true, false, false, false]);
    expect(await canGrade(teacher, undefined)).toBe(false);
  });
});
