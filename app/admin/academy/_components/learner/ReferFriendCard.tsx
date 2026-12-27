"use client";

import { useState } from "react";
import { Gift, Copy, Check, Share2 } from "lucide-react";
import { REFERRAL_PAY_PERCENT } from "@/lib/academy/pricing";
import { usePortalI18n } from "@/app/admin/_components/PortalI18n";

// Shown at the bottom of every learner page (app/admin/layout.tsx). The
// friend registers through `link`; once their account is created the
// learner's next mobile money course payment is REFERRAL_PAY_PERCENT of the
// price (lib/db/referrals.ts).
export default function ReferFriendCard({
  link,
  friendsJoined,
  readyPayPercent,
  rewardInUse,
}: {
  link: string;
  friendsJoined: number;
  readyPayPercent: number | null;
  rewardInUse: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const { t } = usePortalI18n();
  const message = t.referral.message(link);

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
      data-tour="refer-friend"
      aria-labelledby="refer-friend-title"
      className="mx-auto mt-10 max-w-6xl overflow-hidden rounded-3xl border border-brand-red/15 bg-gradient-to-br from-brand-red/10 via-brand-yellow/10 to-transparent p-5 sm:p-6 lg:grid lg:grid-cols-2 lg:items-center lg:gap-8"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-red text-white">
          <Gift size={18} />
        </span>
        <div className="min-w-0">
          <h2 id="refer-friend-title" className="font-bold text-brand-dark dark:text-white">
            {t.referral.title(REFERRAL_PAY_PERCENT)}
          </h2>
          <p className="mt-1 text-sm text-brand-gray dark:text-white/70">
            {readyPayPercent !== null
              ? t.referral.ready(readyPayPercent)
              : rewardInUse
                ? t.referral.inUse
                : t.referral.invite(REFERRAL_PAY_PERCENT)}
          </p>
          {friendsJoined > 0 && (
            <p className="mt-1 text-xs font-medium text-brand-gray dark:text-white/60">
              {t.referral.friendsJoined(friendsJoined)}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 lg:mt-0">
        <div className="flex items-center gap-2 rounded-2xl border border-black/10 bg-white p-1.5 pl-4 dark:border-white/15 dark:bg-brand-dark-2">
          <span className="min-w-0 flex-1 truncate text-sm text-brand-dark dark:text-white" title={link}>
            {link.replace(/^https?:\/\//, "")}
          </span>
          <button
            type="button"
            onClick={copy}
            className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-brand-dark px-3 text-xs font-semibold text-white dark:bg-white dark:text-brand-dark"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? t.referral.copied : t.referral.copy}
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
            <Share2 size={16} /> {t.referral.share}
          </button>
        </div>
      </div>
    </section>
  );
}
