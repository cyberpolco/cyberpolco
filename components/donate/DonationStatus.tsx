"use client";

import { useEffect, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Copy, HandHeart, Loader2, MessageCircle, PartyPopper, Smartphone, XCircle } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useToast } from "@/components/ui/toast";
import { getDonationStatusAction, retryDonationPaymentAction } from "@/lib/actions/donations";
import { BASE_URL } from "@/lib/seo";
import type { DonationStatus as Status } from "@/lib/db/donations";

const POLL_INTERVAL_MS = 4000;

function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits ? `+${digits}` : "";
}

export default function DonationStatus({
  token,
  initialStatus,
  amountLabel,
  firstName,
  email,
  phone: initialPhone,
}: {
  token: string;
  initialStatus: Status;
  amountLabel: string;
  firstName: string;
  email: string;
  phone: string;
}) {
  const t = useTranslations("donate");
  const locale = useLocale();
  const { push } = useToast();
  const [status, setStatus] = useState(initialStatus);
  const [phone, setPhone] = useState(initialPhone);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (status !== "pending_payment") return;
    const interval = setInterval(async () => {
      const result = await getDonationStatusAction(token);
      if (result.status && result.status !== status) setStatus(result.status);
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [status, token]);

  function retry() {
    startTransition(async () => {
      const result = await retryDonationPaymentAction(token, phone);
      if (!result.ok) {
        push(t(`errors.${result.error}`), { variant: "error" });
        return;
      }
      setStatus("pending_payment");
    });
  }

  if (status === "pending_payment") {
    return (
      <div className="text-center">
        <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-brand-blue/20" />
          <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-brand-blue/10 text-brand-blue">
            <Smartphone size={34} />
          </span>
        </div>
        <p className="mx-auto mt-6 max-w-md text-lg text-brand-dark">
          {t("statusPending", { amount: amountLabel, phone: initialPhone })}
        </p>
        <p className="mt-4 flex items-center justify-center gap-2 text-sm text-brand-gray">
          <Loader2 size={14} className="animate-spin" /> {t("statusPendingHint")}
        </p>
      </div>
    );
  }

  if (status === "completed") {
    const donateUrl = `${BASE_URL}/${locale}/donate`;
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`${t("shareText")} ${donateUrl}`)}`;
    return (
      <div className="text-center">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-600/10 text-green-600">
          <PartyPopper size={36} />
        </span>
        <h2 className="mt-6 text-3xl font-bold text-brand-dark">{t("statusCompletedTitle", { name: firstName })}</h2>
        <p className="mx-auto mt-3 max-w-md text-brand-gray">
          {t("statusCompletedBody", { amount: amountLabel, email })}
        </p>

        <div className="mx-auto mt-8 max-w-md rounded-2xl bg-brand-dark-2/5 p-6">
          <p className="font-semibold text-brand-dark">{t("shareTitle")}</p>
          <p className="mt-1 text-sm text-brand-gray">{t("shareBody")}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-sm font-semibold text-white"
            >
              <MessageCircle size={16} /> {t("shareWhatsApp")}
            </a>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(donateUrl);
                  push(t("copied"));
                } catch {
                  /* clipboard blocked — nothing to do */
                }
              }}
              className="flex items-center gap-2 rounded-full border border-black/10 px-5 py-2.5 text-sm font-semibold text-brand-dark"
            >
              <Copy size={16} /> {t("copyLink")}
            </button>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-5 text-sm font-semibold">
          <Link href="/" className="text-brand-blue">
            {t("backHome")}
          </Link>
          <Link href="/donate" className="flex items-center gap-1.5 text-brand-red">
            <HandHeart size={16} /> {t("newDonation")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-start gap-3 text-brand-dark">
        <XCircle size={24} className="mt-0.5 shrink-0 text-brand-red" />
        <p>{t("statusFailed")}</p>
      </div>
      <label htmlFor="retry-phone" className="mb-1.5 mt-6 block text-sm font-medium text-brand-dark">
        {t("phone")}
      </label>
      <input
        id="retry-phone"
        type="tel"
        inputMode="tel"
        value={phone}
        onChange={(e) => setPhone(normalizePhone(e.target.value))}
        className="w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-brand-blue"
      />
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={retry}
          disabled={isPending}
          className="flex items-center gap-2 rounded-full bg-brand-red px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {isPending && <Loader2 size={16} className="animate-spin" />}
          {isPending ? t("retrying") : t("retry")}
        </button>
        <Link href="/contact" className="text-sm font-semibold text-brand-red">
          {t("contactLink")}
        </Link>
      </div>
    </div>
  );
}
