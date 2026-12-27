"use client";

import { useState } from "react";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import { agreeToSecurityPolicyAction } from "@/lib/actions/security-policy";

export default function AgreeForm({ version }: { version: string }) {
  const [agreed, setAgreed] = useState(false);
  return (
    <form action={agreeToSecurityPolicyAction} className="mt-8 border-t border-black/10 pt-6 dark:border-white/10">
      <input type="hidden" name="version" value={version} />
      <label className="flex cursor-pointer items-start gap-3 text-sm font-medium text-brand-dark dark:text-white">
        <input
          type="checkbox"
          name="agree"
          required
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-brand-blue"
        />
        I have read and agree to the Information Security Policy.
      </label>
      <SubmitButton pendingLabel="Saving..." disabled={!agreed} className="mt-5 w-full sm:w-auto">
        Continue
      </SubmitButton>
    </form>
  );
}
