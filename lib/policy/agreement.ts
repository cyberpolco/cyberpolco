import type { Role } from "@/lib/auth/roles";
import type { ViewerType } from "@/lib/db/users";
import { SECURITY_POLICY_PATH, SECURITY_POLICY_VERSION } from "./security-policy";

/**
 * The public Terms of Use and Refund Policy (lib/content/legal.ts), as learners
 * agree to them. Raise it when either changes in a way that matters to them:
 * every learner is then asked again. The prefix keeps it apart from the
 * security policy's versions, which share users.policyVersion.
 */
export const TERMS_VERSION = "terms-1.0";
export const TERMS_PATH = "/admin/terms";

type Account = { role: Role; viewerType?: ViewerType | null; policyVersion?: string | null };

/** What this account has to agree to before using the portal, if anything. */
export function agreementFor(account: Account) {
  if (account.role !== "viewer") {
    return { version: SECURITY_POLICY_VERSION, path: SECURITY_POLICY_PATH, activity: "policy.agreed" } as const;
  }
  if (account.viewerType === "academy_student") {
    return { version: TERMS_VERSION, path: TERMS_PATH, activity: "terms.agreed" } as const;
  }
  return null; // Starlink clients
}

/** The agreement still missing, or null when they can go ahead. */
export function pendingAgreement(account: Account) {
  const agreement = agreementFor(account);
  return agreement && agreement.version !== account.policyVersion ? agreement : null;
}
