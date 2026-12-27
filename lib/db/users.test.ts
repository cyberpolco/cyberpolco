import { describe, expect, it } from "vitest";
import { computeUsersStats, toPublicUser, type User } from "./users";
import { ROLE_LABELS, type Role } from "@/lib/auth/roles";

function makeUser(role: Role, overrides: Partial<User> = {}): User {
  return {
    id: `user-${role}`,
    email: `${role}@example.com`,
    passwordHash: "hash",
    role,
    name: null,
    mustChangePassword: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    createdBy: null,
    lastLoginAt: null,
    viewerType: null,
    linkedId: null,
    phone: null,
    phoneUpdatedAt: null,
    momoPhone: null,
    smsPhone: null,
    whatsappPhone: null,
    sessionVersion: 1,
    ...overrides,
  };
}

describe("computeUsersStats", () => {
  it("counts users per role, covering every role including the newest ones", () => {
    const stats = computeUsersStats([
      makeUser("super_admin"),
      makeUser("technician"),
      makeUser("technician", { id: "user-technician-2" }),
      makeUser("teacher"),
    ]);

    expect(stats.byRole).toEqual([
      { label: ROLE_LABELS.super_admin, value: 1 },
      { label: ROLE_LABELS.content_editor, value: 0 },
      { label: ROLE_LABELS.hr_recruiter, value: 0 },
      { label: ROLE_LABELS.technician, value: 2 },
      { label: ROLE_LABELS.teacher, value: 1 },
      { label: ROLE_LABELS.viewer, value: 0 },
    ]);
  });

  it("splits staff from students and clients and counts recent sign-ins", () => {
    const now = new Date("2026-12-19T00:00:00.000Z");
    const stats = computeUsersStats(
      [
        makeUser("super_admin", { lastLoginAt: "2026-12-18T00:00:00.000Z" }),
        makeUser("teacher", { lastLoginAt: "2026-10-01T00:00:00.000Z" }),
        makeUser("viewer", { id: "s1", viewerType: "academy_student", lastLoginAt: "2026-12-01T00:00:00.000Z" }),
        makeUser("viewer", { id: "s2", viewerType: "academy_student" }),
        makeUser("viewer", { id: "c1", viewerType: "starlink_client" }),
      ],
      now
    );
    expect(stats).toMatchObject({ total: 5, staff: 2, students: 2, clients: 1, activeLast30Days: 2 });
  });

  it("handles an empty list", () => {
    const stats = computeUsersStats([]);
    expect(stats.byRole.every((r) => r.value === 0)).toBe(true);
  });
});

describe("toPublicUser", () => {
  it("removes the password hash and session version, and nothing else", () => {
    const user = makeUser("teacher", { name: "Ada", passwordHash: "secret-hash" });
    const { passwordHash, sessionVersion, ...rest } = user;
    expect(toPublicUser(user)).toStrictEqual(rest);
    expect(JSON.stringify(toPublicUser(user))).not.toContain(passwordHash);
    // The original stays usable on the server.
    expect(user).toMatchObject({ passwordHash, sessionVersion });
  });
});
