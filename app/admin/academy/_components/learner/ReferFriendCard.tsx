"use client";

import { useState } from "react";
import { Gift, Copy, Check, Share2 } from "lucide-react";
import { REFERRAL_PAY_PERCENT } from "@/lib/academy/pricing";

// Shown at the bottom of every learner page (app/admin/layout.tsx). The
// friend registers through `link`; once their account is created the
// learner's next mobile money course payment is REFERRAL_PAY_PERCENT of the
// price (lib/db/referrals.ts).
export default function ReferFriendCard({
  link,
  friendsJoined,
  rewardReady,
  rewardInUse,
}: {
  link: string;
  friendsJoined: number;
  rewardReady: boolean;
  rewardInUse: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const message = `Join me at Cyber PolCo Academy! Register here: ${link}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (e.g. insecure context): the link is still visible to copy by hand.
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Cyber PolCo Academy", text: message, url: link });
      } catch {
        // Dismissed by the user.
      }
    } else {
      await copy();
    }
  }

  return (
    <section
      aria-labelledby="refer-friend-title"
      className="mx-auto mt-10 max-w-3xl overflow-hidden rounded-3xl border border-brand-red/15 bg-gradient-to-br from-brand-red/10 via-brand-yellow/10 to-transparent p-5 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-red text-white">
          <Gift size={18} />
        </span>
        <div className="min-w-0">
          <h2 id="refer-friend-title" className="font-bold text-brand-dark dark:text-white">
            Refer a friend, pay {REFERRAL_PAY_PERCENT}% for your next course
          </h2>
          <p className="mt-1 text-sm text-brand-gray dark:text-white/70">
            {rewardReady
              ? `Your reward is ready: your next course payment by mobile money costs only ${REFERRAL_PAY_PERCENT}%.`
              : rewardInUse
                ? "Your reward is being used on a payment that's in progress."
                : `Share your link. As soon as a friend registers with it, your next course costs ${REFERRAL_PAY_PERCENT}% of the price.`}
          </p>
          {friendsJoined > 0 && (
            <p className="mt-1 text-xs font-medium text-brand-gray dark:text-white/60">
              {friendsJoined} friend{friendsJoined === 1 ? "" : "s"} joined with your link
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-2xl border border-black/10 bg-white p-1.5 pl-4 dark:border-white/15 dark:bg-brand-dark-2">
        <span className="min-w-0 flex-1 truncate text-sm text-brand-dark dark:text-white" title={link}>
          {link.replace(/^https?:\/\//, "")}
        </span>
        <button
          type="button"
          onClick={copy}
          className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-brand-dark px-3 text-xs font-semibold text-white dark:bg-white dark:text-brand-dark"
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 text-sm font-semibold text-white"
        >
          WhatsApp
        </a>
        <button
          type="button"
          onClick={share}
          className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-black/10 bg-white px-4 text-sm font-semibold text-brand-dark dark:border-white/15 dark:bg-brand-dark-2 dark:text-white"
        >
          <Share2 size={16} /> Share
        </button>
      </div>
    </section>
  );
}
