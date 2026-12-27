"use client";

import { useState } from "react";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import { agreeAction } from "@/lib/actions/agreement";

export default function AgreeForm({
  version,
  label,
  buttonLabel,
  pendingLabel,
}: {
  version: string;
  label: string;
  buttonLabel: string;
  pendingLabel: string;
}) {
  const [agreed, setAgreed] = useState(false);
  return (
    <form action={agreeAction} className="mt-8 border-t border-black/10 pt-6 dark:border-white/10">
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
        {label}
      </label>
      <SubmitButton pendingLabel={pendingLabel} disabled={!agreed} className="mt-5 w-full sm:w-auto">
        {buttonLabel}
      </SubmitButton>
    </form>
  );
}
