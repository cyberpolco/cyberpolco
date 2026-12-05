"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { setPortalLocaleAction } from "@/lib/actions/portal-locale";
import { usePortalI18n } from "./PortalI18n";

const OPTIONS = [
  { value: "fr", label: "Français" },
  { value: "en", label: "English" },
] as const;

export default function LanguageToggle({ className = "" }: { className?: string }) {
  const { locale, t } = usePortalI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <Languages size={16} className="shrink-0 text-brand-gray dark:text-white/60" aria-hidden="true" />
      <div role="radiogroup" aria-label={t.chrome.language} className="flex flex-1 rounded-full bg-black/5 p-1 dark:bg-white/10">
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={locale === o.value}
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                await setPortalLocaleAction(o.value);
                router.refresh();
              })
            }
            className={`min-h-8 flex-1 rounded-full px-3 text-xs font-semibold transition-colors disabled:opacity-60 ${
              locale === o.value ? "bg-white text-brand-dark shadow-sm dark:bg-brand-dark dark:text-white" : "text-brand-gray dark:text-white/60"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
