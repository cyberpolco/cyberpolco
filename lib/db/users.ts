import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { db } from "./client";
import { academyEnrollments, users as usersTable } from "./schema";
import type { OwnNumbers } from "@/lib/messaging/own-numbers";
import { ROLES, ROLE_LABELS, type Role } from "@/lib/auth/roles";

export type { Role };
export type ViewerType = "starlink_client" | "academy_student";

export type User = {
  id: string;
  email: string;
  passwordHash: string;
  role: Role;
  name: string | null;
  mustChangePassword: boolean;
  createdAt: string;
  createdBy: string | null;
  lastLoginAt: string | null;
  viewerType: ViewerType | null;
  linkedId: string | null;
  phone: string | null;
  phoneUpdatedAt: string | null;
  sessionVersion: number;
  // Left out when creating an account: nobody has agreed yet.
  policyVersion?: string | null;
  policyAgreedAt?: string | null;
  // Left out when creating an account: it sees the walkthrough at first login.
  onboardedAt?: string | null;
} & OwnNumbers;

/**
 * A user as Client Components may receive it: whatever they are given is sent
 * to the browser, shown or not. `never` makes passing a whole User an error.
 */
export type PublicUser = Omit<User, "passwordHash" | "sessionVersion"> & {
  passwordHash?: never;
  sessionVersion?: never;
};

export function toPublicUser(user: User): PublicUser {
  const copy: Partial<User> = { ...user };
  delete copy.passwordHash;
  delete copy.sessionVersion;
  return copy as PublicUser;
}

/** What a session is checked against, and refreshed from, on every request. */
export type SessionAccount = Pick<
  User,
  "id" | "email" | "role" | "mustChangePassword" | "viewerType" | "linkedId" | "sessionVersion" | "onboardedAt"
>;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function getUsers(): Promise<User[]> {
  return db.select().from(usersTable);
}

export async function getUserById(id: string): Promise<User | undefined> {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  return user;
}

export async function getSessionAccount(id: string): Promise<SessionAccount | undefined> {
  const [account] = await db
    .select({
      id: usersTable.id,
      email: usersTable.email,
      role: usersTable.role,
      mustChangePassword: usersTable.mustChangePassword,
      viewerType: usersTable.viewerType,
      linkedId: usersTable.linkedId,
      sessionVersion: usersTable.sessionVersion,
      onboardedAt: usersTable.onboardedAt,
    })
    .from(usersTable)
    .where(eq(usersTable.id, id));
  return account;
}

/** Which of the two accounts an email can have: staff, or client/student. */
export type AccountSide = "staff" | "viewer";

export const sideOfRole = (role: Role): AccountSide => (role === "viewer" ? "viewer" : "staff");

/** Account id -> learner or Starlink client, for those of `ids` that are one. */
export async function getViewerTypes(ids: string[]): Promise<Map<string, ViewerType>> {
  if (ids.length === 0) return new Map();
  const rows = await db
    .select({ id: usersTable.id, viewerType: usersTable.viewerType })
    .from(usersTable)
    .where(inArray(usersTable.id, ids));
  return new Map(rows.flatMap((r) => (r.viewerType ? [[r.id, r.viewerType] as const] : [])));
}

export async function getUserByEmail(email: string, side: AccountSide): Promise<User | undefined> {
  const [user] = await db
    .select()
    .from(usersTable)
    .where(
      and(
        eq(usersTable.email, normalizeEmail(email)),
        side === "viewer" ? eq(usersTable.role, "viewer") : ne(usersTable.role, "viewer")
      )
    );
  return user;
}

// Resolves a viewer account by the internal id of its linked academy
// enrollment or Starlink client row — not the human-readable Student/Client
// ID, which callers must resolve to that internal id first.
export async function getUserByLinkedId(viewerType: ViewerType, linkedId: string): Promise<User | undefined> {
  const [user] = await db
    .select()
    .from(usersTable)
    .where(and(eq(usersTable.viewerType, viewerType), eq(usersTable.linkedId, linkedId)));
  return user;
}

export async function countUsers(): Promise<number> {
  const rows = await db.select({ id: usersTable.id }).from(usersTable);
  return rows.length;
}

export async function countSuperAdmins(): Promise<number> {
  const rows = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.role, "super_admin"));
  return rows.length;
}

// Compared by the database against the stored row, so every caller that
// changes a password or what an account can access ends its sessions.
const SESSION_VERSION_AFTER_SAVE = sql`${usersTable.sessionVersion} + case when
  (${usersTable.passwordHash}, ${usersTable.role}, ${usersTable.viewerType}, ${usersTable.linkedId})
  is distinct from (excluded.password_hash, excluded.role, excluded.viewer_type, excluded.linked_id)
  then 1 else 0 end`;

/** Numbers left out are kept as they are. */
export async function saveUser(
  user: Omit<User, "sessionVersion" | keyof OwnNumbers> & Partial<OwnNumbers>
): Promise<void> {
  // A sessionVersion spread in from a loaded user may be out of date.
  const values: typeof user & { sessionVersion?: number } = {
    ...user,
    email: normalizeEmail(user.email),
  };
  delete values.sessionVersion;
  await db
    .insert(usersTable)
    .values(values)
    .onConflictDoUpdate({
      target: usersTable.id,
      set: { ...values, sessionVersion: SESSION_VERSION_AFTER_SAVE },
    });
}

const NEXT_SESSION_VERSION = sql`${usersTable.sessionVersion} + 1`;

/** Ends every session of this account. */
export async function endUserSessions(id: string): Promise<void> {
  await db.update(usersTable).set({ sessionVersion: NEXT_SESSION_VERSION }).where(eq(usersTable.id, id));
}

export async function deleteUser(id: string): Promise<void> {
  await db.delete(usersTable).where(eq(usersTable.id, id));
}

/**
 * Also ends every session of the account. Returns the new session version,
 * for giving the person who just changed their own password a fresh session.
 */
export async function updateUserPassword(
  id: string,
  passwordHash: string,
  mustChangePassword: boolean
): Promise<number> {
  const [updated] = await db
    .update(usersTable)
    .set({ passwordHash, mustChangePassword, sessionVersion: NEXT_SESSION_VERSION })
    .where(eq(usersTable.id, id))
    .returning({ sessionVersion: usersTable.sessionVersion });
  if (!updated) throw new Error("Password not changed: the account no longer exists.");
  return updated.sessionVersion;
}

/** False when they had already agreed to it: the first date is kept. */
export async function recordPolicyAgreement(id: string, version: string): Promise<boolean> {
  const updated = await db
    .update(usersTable)
    .set({ policyVersion: version, policyAgreedAt: new Date().toISOString() })
    .where(and(eq(usersTable.id, id), sql`${usersTable.policyVersion} is distinct from ${version}`))
    .returning({ id: usersTable.id });
  return updated.length > 0;
}

/** They reached the end of the walkthrough: it never shows again. */
export async function markOnboarded(id: string): Promise<void> {
  await db
    .update(usersTable)
    .set({ onboardedAt: new Date().toISOString() })
    .where(and(eq(usersTable.id, id), isNull(usersTable.onboardedAt)));
}

export async function touchLastLogin(id: string): Promise<void> {
  await db
    .update(usersTable)
    .set({ lastLoginAt: new Date().toISOString() })
    .where(eq(usersTable.id, id));
}

export async function updateUserPhone(id: string, phone: string, updatedAt: string): Promise<void> {
  await db
    .update(usersTable)
    .set({ phone, phoneUpdatedAt: updatedAt })
    .where(eq(usersTable.id, id));
}

export async function getTechnicianEmails(): Promise<string[]> {
  const rows = await db
    .select({ email: usersTable.email })
    .from(usersTable)
    .where(eq(usersTable.role, "technician"));
  return rows.map((r) => r.email);
}

/** WhatsApp numbers of staff, by role or for one person. */
export async function getStaffPhones(who: { roles: Exclude<Role, "viewer">[] } | { userId: string }): Promise<string[]> {
  const rows = await db
    .select({ phone: usersTable.phone, whatsappPhone: usersTable.whatsappPhone })
    .from(usersTable)
    .where(
      and(
        "roles" in who ? inArray(usersTable.role, who.roles) : eq(usersTable.id, who.userId),
        ne(usersTable.role, "viewer")
      )
    );
  return [...new Set(rows.flatMap((r) => r.whatsappPhone ?? r.phone ?? []))];
}

const OWN_NUMBERS = {
  momoPhone: usersTable.momoPhone,
  smsPhone: usersTable.smsPhone,
  whatsappPhone: usersTable.whatsappPhone,
};

export type NumbersOwner = { starlinkClientId: string } | { studentId: string };

/** What a client or student set in their account; undefined without an account. */
export async function getOwnNumbers(owner: NumbersOwner): Promise<OwnNumbers | undefined> {
  const [row] =
    "studentId" in owner
      ? // The account is linked to any one of the student's courses.
        await db
          .select(OWN_NUMBERS)
          .from(usersTable)
          .innerJoin(academyEnrollments, eq(academyEnrollments.id, usersTable.linkedId))
          .where(and(eq(usersTable.viewerType, "academy_student"), eq(academyEnrollments.studentId, owner.studentId)))
          .limit(1)
      : await db
          .select(OWN_NUMBERS)
          .from(usersTable)
          .where(and(eq(usersTable.viewerType, "starlink_client"), eq(usersTable.linkedId, owner.starlinkClientId)))
          .limit(1);
  return row;
}

export async function saveOwnNumbers(userId: string, numbers: OwnNumbers): Promise<void> {
  await db.update(usersTable).set(numbers).where(eq(usersTable.id, userId));
}

export async function getSuperAdminEmails(): Promise<string[]> {
  const rows = await db
    .select({ email: usersTable.email })
    .from(usersTable)
    .where(eq(usersTable.role, "super_admin"));
  return rows.map((r) => r.email);
}

export type UsersStats = {
  total: number;
  staff: number;
  students: number;
  clients: number;
  /** Accounts that signed in within the last 30 days. */
  activeLast30Days: number;
  byRole: { label: string; value: number }[];
};

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function computeUsersStats(users: User[], now: Date = new Date()): UsersStats {
  const activeSince = now.getTime() - THIRTY_DAYS_MS;
  return {
    total: users.length,
    staff: users.filter((u) => u.role !== "viewer").length,
    students: users.filter((u) => u.role === "viewer" && u.viewerType === "academy_student").length,
    clients: users.filter((u) => u.role === "viewer" && u.viewerType === "starlink_client").length,
    activeLast30Days: users.filter((u) => u.lastLoginAt && new Date(u.lastLoginAt).getTime() >= activeSince).length,
    byRole: ROLES.map((role) => ({
      label: ROLE_LABELS[role],
      value: users.filter((u) => u.role === role).length,
    })),
  };
}

export async function getUsersStats(): Promise<UsersStats> {
  return computeUsersStats(await getUsers());
}
