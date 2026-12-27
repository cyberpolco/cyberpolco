import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE_NAME, verifySessionToken, type SessionPayload } from "./session";
import type { Role } from "./roles";
import { getSessionAccount } from "@/lib/db/users";

// Once per page render, however many components ask (actions and route
// handlers aren't renders, so there each call looks it up).
const loadSession = cache(async (token: string | undefined): Promise<SessionPayload | null> => {
  const result = verifySessionToken(token);
  if (!result.valid) return null;

  // The signature only proves we issued the cookie. The account decides
  // whether it still works, and what it gives access to right now.
  const account = await getSessionAccount(result.userId);
  if (!account || account.sessionVersion !== result.sessionVersion) return null;
  return {
    userId: account.id,
    email: account.email,
    role: account.role,
    mustChangePassword: account.mustChangePassword,
    viewerType: account.viewerType,
    linkedId: account.linkedId,
    sessionVersion: account.sessionVersion,
    // From the cookie, so that pages and proxy.ts always agree on it.
    policyVersion: result.policyVersion,
    walkthroughDue: Boolean(result.walkthroughDue) && !account.onboardedAt,
  };
});

export async function getSession(): Promise<SessionPayload | null> {
  return loadSession((await cookies()).get(ADMIN_COOKIE_NAME)?.value);
}

/**
 * Checks the cookie alone, not whether the session was ended since. Only for
 * the speed test, where a database lookup would distort the measurement and
 * nothing is read or changed. Everything else uses getSession.
 */
export async function getUnverifiedSessionUserId(): Promise<string | null> {
  const result = verifySessionToken((await cookies()).get(ADMIN_COOKIE_NAME)?.value);
  return result.valid ? result.userId : null;
}

/** Sends someone whose session no longer works to the login page. */
export async function leaveEndedSession(): Promise<never> {
  const cookieStore = await cookies();
  try {
    cookieStore.delete(ADMIN_COOKIE_NAME);
  } catch {
    // Rendering a page, where cookies are read-only: a route has to do it.
    redirect("/admin/session-ended");
  }
  // In an action. Redirecting one to a route handler would leave the browser
  // on the handler's URL, where the login form can't be submitted.
  redirect("/admin/login?ended=1");
}

/**
 * Defense-in-depth for Server Components/Actions — proxy.ts already gates
 * routes by role, but a Server Action reference can still be invoked
 * directly, so mutating actions should call this too, not rely on the
 * route guard alone.
 */
export async function requireRole(allowed: Role[]): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) return leaveEndedSession();
  if (!allowed.includes(session.role)) redirect("/admin/dashboard");
  return session;
}
