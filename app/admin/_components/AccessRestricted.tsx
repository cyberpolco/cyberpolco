"use client";

import { createPortal } from "react-dom";
import { useEffect, useRef } from "react";
import { ShieldAlert } from "lucide-react";

/** Shown when staff pick a locked menu entry. The pages themselves are guarded by proxy.ts. */
export default function AccessRestricted({ section, onClose }: { section: string; onClose: () => void }) {
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Read before moving the focus here, to give it back on closing.
    const opener = document.activeElement;
    button.current?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div className="fb-dialog-overlay absolute inset-0 bg-black/50" onClick={onClose} aria-hidden="true" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="restricted-title"
        aria-describedby="restricted-body"
        className="fb-dialog-panel relative w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl dark:bg-brand-dark-2"
      >
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-red/10 text-brand-red">
          <ShieldAlert size={24} aria-hidden />
        </span>
        <h2 id="restricted-title" className="mt-4 text-base font-bold text-brand-dark dark:text-white">
          Access Restricted
        </h2>
        <div id="restricted-body" className="mt-2 space-y-2 text-sm text-brand-gray dark:text-white/60">
          <p>
            You do not have the required clearance to access{" "}
            <strong className="font-semibold text-brand-dark dark:text-white">{section}</strong>. This section is
            reserved for authorized personnel.
          </p>
          <p>If your duties require access, please contact a Super Admin.</p>
        </div>
        <button
          type="button"
          ref={button}
          onClick={onClose}
          className="mt-5 rounded-full bg-brand-red px-6 py-2 text-sm font-semibold text-white"
        >
          Understood
        </button>
      </div>
    </div>,
    document.body
  );
}
