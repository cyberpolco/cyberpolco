import { clearLoginAttempts, countLoginAttempt } from "./login-lockout";
import type { LoginTab } from "./login-tabs";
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

/**
 * An email can have a staff account and a client one: the tab says which is
 * meant. With only the other kind, that one is returned, so the login page can
 * point to the right tab.
 */
export async function findUserByIdentifier(identifier: string, tab: LoginTab): Promise<User | undefined> {
  if (EMAIL_PATTERN.test(identifier)) {
    // Always both, so timing doesn't reveal which accounts exist.
    const [staff, viewer] = await Promise.all([
      getUserByEmail(identifier, "staff"),
      getUserByEmail(identifier, "viewer"),
    ]);
    return tab === "admin" ? (staff ?? viewer) : (viewer ?? staff);
  }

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

export type LoginResult =
  | { status: "ok"; user: User }
  // showCaptcha: the next try on this account will need one.
  // account: whose login was tried, if it exists. For the activity log only,
  // never shown: the visitor must not learn which accounts exist.
  | { status: "invalid"; showCaptcha: boolean; account?: User }
  | { status: "captcha" }
  | { status: "locked"; account?: User };

/**
 * `verifyCaptcha` is only called once the account has had a few wrong
 * passwords; most logins never need it.
 */
export async function attemptLogin(
  identifier: string,
  password: string,
  tab: LoginTab,
  verifyCaptcha: () => Promise<boolean>
): Promise<LoginResult> {
  const trimmed = identifier.trim();
  if (!isValidLoginIdentifier(trimmed)) return { status: "invalid", showCaptcha: false };

  const user = await findUserByIdentifier(trimmed, tab);
  const attempt = await countLoginAttempt(user?.id, trimmed);
  if (attempt.locked) return { status: "locked", account: user };
  if (attempt.needsCaptcha && !(await verifyCaptcha())) return { status: "captcha" };

  const allowed = user && isAllowedIdentifierForUser(user, trimmed) ? user : undefined;

  // Always runs, even with no account, so timing doesn't reveal who exists.
  const valid = await verifyLoginPassword(password, allowed?.passwordHash);
  if (!allowed || !valid) return { status: "invalid", showCaptcha: attempt.nextNeedsCaptcha, account: user };

  await clearLoginAttempts(allowed.id);
  return { status: "ok", user: allowed };
}
