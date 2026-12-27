"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

// A teacher's personal registration links — see lib/db/teacher-links.ts.
export default function TeacherLinkCard({ links }: { links: { label: string; url: string }[] }) {
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // Clipboard blocked: the link is still visible to copy by hand.
    }
  }

  return (
    <section data-tour="teacher-link" className="mt-8 rounded-2xl border border-black/5 bg-white p-6 dark:border-white/10 dark:bg-brand-dark-2">
      <h2 className="text-lg font-semibold text-brand-dark dark:text-white">Your registration link</h2>
      <p className="mt-1 text-sm text-brand-gray dark:text-white/60">
        Learners who register through it are assigned to you once their account is created.
      </p>
      <ul className="mt-4 grid gap-3 *:min-w-0 xl:grid-cols-2">
        {links.map(({ label, url }) => (
          <li
            key={url}
            className="flex flex-wrap items-center gap-3 rounded-xl border border-black/10 p-3 text-sm dark:border-white/15"
          >
            <span className="font-medium text-brand-dark dark:text-white">{label}</span>
            <span className="min-w-0 flex-1 break-all text-brand-gray dark:text-white/60">{url}</span>
            <button
              type="button"
              onClick={() => copy(url)}
              className="flex items-center gap-1.5 rounded-full bg-brand-dark px-3 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-brand-dark"
            >
              {copied === url ? <Check size={14} /> : <Copy size={14} />}
              {copied === url ? "Copied" : "Copy"}
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(url)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-brand-blue hover:underline"
            >
              WhatsApp
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
