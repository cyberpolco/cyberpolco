import type { Metadata } from "next";
import { getSession, leaveEndedSession } from "@/lib/auth/rbac";
import { getUserById } from "@/lib/db/users";
import { logoutAction } from "@/lib/actions/auth";
import { mustAgreeToPolicy, SECURITY_POLICY_VERSION } from "@/lib/policy/security-policy";
import { formatDate } from "@/lib/utils/date-format";
import AgreeForm from "./_components/AgreeForm";
import PolicyDocument from "./_components/PolicyDocument";

export const metadata: Metadata = { title: "Information Security Policy" };

export default async function SecurityPolicyPage() {
  const session = await getSession();
  if (!session) return leaveEndedSession();

  // Already agreed: the same page, to read again, inside the portal.
  if (!mustAgreeToPolicy(session)) {
    const agreedAt = (await getUserById(session.userId))?.policyAgreedAt;
    return (
      <PolicyDocument>
        {agreedAt && (
          <p className="mt-8 border-t border-black/10 pt-6 text-sm font-medium text-brand-dark dark:border-white/10 dark:text-white">
            You agreed to this policy on {formatDate(agreedAt)}.
          </p>
        )}
      </PolicyDocument>
    );
  }

  return (
    <div className="px-4 py-8 sm:py-12">
      <p className="mx-auto mb-5 max-w-3xl text-sm text-brand-gray dark:text-white/70">
        Please read this policy and agree to it to continue to the portal.
      </p>
      <PolicyDocument>
        <AgreeForm version={SECURITY_POLICY_VERSION} />
      </PolicyDocument>
      <form action={logoutAction} className="mt-5 text-center">
        <button type="submit" className="text-sm font-medium text-brand-gray underline dark:text-white/60">
          Log out
        </button>
      </form>
    </div>
  );
}
