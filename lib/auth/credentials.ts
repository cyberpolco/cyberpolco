import { clearLoginAttempts, countLoginAttempt } from "./login-lockout";
import { verifyLoginPassword } from "./password";
import { getUserByEmail, getUserByLinkedId, type User } from "@/lib/db/users";
import { getEnrollmentByStudentId } from "@/lib/db/academy";
import { getStarlinkClientByClientId } from "@/lib/db/starlink";
import { isValidStudentId } from "@/lib/content/academy-options";
import { isValidClientId } from "@/lib/content/starlink-options";
import { isLoginId } from "@/lib/content/login-id-format";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// A viewer (student/client) may sign in with either their email or their
// Student/Client ID; staff accounts only ever have an email. This checks
// the identifier is shaped like one of those before any DB lookup happens.
export function isValidLoginIdentifier(identifier: string): boolean {
  return EMAIL_PATTERN.test(identifier) || isValidStudentId(identifier) || isValidClientId(identifier);
}

export async function findUserByIdentifier(identifier: string): Promise<User | undefined> {
  if (EMAIL_PATTERN.test(identifier)) return getUserByEmail(identifier);

  if (isValidStudentId(identifier)) {
    const enrollment = await getEnrollmentByStudentId(identifier);
    return enrollment ? getUserByLinkedId("academy_student", enrollment.id) : undefined;
  }

  if (isValidClientId(identifier)) {
    const client = await getStarlinkClientByClientId(identifier);
    return client ? getUserByLinkedId("starlink_client", client.id) : undefined;
  }

  return undefined;
}

// Academy students sign in with their cpcac…@cyberpolco.com login ID and
// nothing else — not their Student ID, not their personal email — whichever
// tab of the login page they use.
export function isAllowedIdentifierForUser(user: User, identifier: string): boolean {
  if (user.viewerType !== "academy_student") return true;
  return isLoginId("ac", identifier) && identifier.trim().toLowerCase() === user.email.toLowerCase();
}

export type LoginResult = { status: "ok"; user: User } | { status: "invalid" } | { status: "locked" };

export async function attemptLogin(identifier: string, password: string): Promise<LoginResult> {
  const trimmed = identifier.trim();
  if (!isValidLoginIdentifier(trimmed)) return { status: "invalid" };

  const user = await findUserByIdentifier(trimmed);
  if (!(await countLoginAttempt(user?.id, trimmed))) return { status: "locked" };

  const allowed = user && isAllowedIdentifierForUser(user, trimmed) ? user : undefined;

  // Always runs, even with no account, so timing doesn't reveal who exists.
  const valid = await verifyLoginPassword(password, allowed?.passwordHash);
  if (!allowed || !valid) return { status: "invalid" };

  await clearLoginAttempts(allowed.id);
  return { status: "ok", user: allowed };
}
