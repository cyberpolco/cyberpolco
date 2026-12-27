"use client";

import { startTransition, useActionState } from "react";
import { saveMyNumbersAction } from "@/lib/actions/my-numbers";
import type { OwnNumbers } from "@/lib/messaging/own-numbers";
import NumberFields from "./NumberFields";
import { usePortalI18n } from "./PortalI18n";

export default function MyNumbersForm({ own, main }: { own: OwnNumbers; main: string | null }) {
  const [state, save, pending] = useActionState(saveMyNumbersAction, null);
  const { t } = usePortalI18n();
  const n = t.numbers;
  return (
    <section className="mt-5 rounded-2xl border border-black/5 bg-white p-5 dark:border-white/10 dark:bg-brand-dark-2">
      <h2 className="font-semibold text-brand-dark dark:text-white">{n.title}</h2>
      <p className="mt-0.5 text-sm text-brand-gray dark:text-white/70">{main ? n.intro(main) : n.introNoMain}</p>
      <form
        // Not `action`: React would then empty the form after an error.
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          startTransition(() => save(data));
        }}
        className="@container mt-4 space-y-4"
      >
        <div className="grid gap-4 @xl:grid-cols-3">
          <NumberFields numbers={own} main={main} labels={n} />
        </div>
        {state && (
          <p role="status" className={`text-sm ${state.ok ? "text-status-good" : "text-brand-red"}`}>
            {state.message}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="rounded-full border border-black/10 px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-black/5 disabled:opacity-50 dark:border-white/15 dark:text-white dark:hover:bg-white/10"
        >
          {pending ? t.common.saving : n.save}
        </button>
      </form>
    </section>
  );
}
