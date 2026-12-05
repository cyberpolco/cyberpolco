"use client";

import { useFormStatus } from "react-dom";
import { LogOut, Loader2 } from "lucide-react";
import { usePortalI18n } from "./PortalI18n";

export default function LogoutButton() {
  const { pending } = useFormStatus();
  const { t } = usePortalI18n();

  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-brand-gray hover:bg-brand-red/10 hover:text-brand-red disabled:opacity-60 dark:text-white/60 dark:hover:bg-brand-red/20 dark:hover:text-white"
    >
      {pending ? <Loader2 size={18} className="animate-spin" /> : <LogOut size={18} />}
      {pending ? t.chrome.loggingOut : t.chrome.logout}
    </button>
  );
}
