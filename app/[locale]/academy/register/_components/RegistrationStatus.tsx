"use client";

import NextLink from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useToast } from "@/components/ui/toast";
import {
  getAcademyRegistrationStatusAction,
  retryAcademyRegistrationPaymentAction,
} from "@/lib/actions/registration";
import type { AcademyApplicationStatus } from "@/lib/db/academy-applications";

const POLL_INTERVAL_MS = 4000;
const POLLING_STATUSES = new Set<AcademyApplicationStatus>(["pending_payment", "paid"]);

function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits ? `+${digits}` : "";
}

export default function RegistrationStatus({
  token,
  initialStatus,
  feeLabel,
  phone: initialPhone,
}: {
  token: string;
  initialStatus: AcademyApplicationStatus;
  feeLabel: string;
  phone: string;
}) {
  const t = useTranslations("academyRegister");
  const { push } = useToast();
  const [status, setStatus] = useState(initialStatus);
  const [phone, setPhone] = useState(initialPhone);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!POLLING_STATUSES.has(status)) return;
    const interval = setInterval(async () => {
      const result = await getAcademyRegistrationStatusAction(token);
      if (result.status && result.status !== status) setStatus(result.status);
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [status, token]);

  function retry() {
    startTransition(async () => {
      const result = await retryAcademyRegistrationPaymentAction(token, phone);
      if (!result.ok) {
        push(t(`errors.${result.error}`), { variant: "error" });
        return;
      }
      setStatus("pending_payment");
    });
  }

  if (status === "pending_payment" || status === "paid") {
    return (
      <div className="flex items-start gap-3 text-brand-dark">
        <Loader2 size={22} className="mt-0.5 shrink-0 animate-spin text-brand-blue" />
        <p>{status === "paid" ? t("statusPaid") : t("statusPending", { fee: feeLabel })}</p>
      </div>
    );
  }

  if (status === "completed") {
    return (
      <div>
        <div className="flex items-start gap-3 text-brand-dark">
          <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-green-600" />
          <p>{t("statusCompleted")}</p>
        </div>
        <NextLink
          href="/admin/login"
          className="mt-6 inline-block rounded-full bg-brand-red px-6 py-3 text-sm font-semibold text-white"
        >
          {t("statusCompletedLogin")}
        </NextLink>
      </div>
    );
  }

  if (status === "rejected") {
    return (
      <div className="flex items-start gap-3 text-brand-dark">
        <XCircle size={22} className="mt-0.5 shrink-0 text-brand-red" />
        <p>
          {t("statusRejected")}{" "}
          <Link href={{ pathname: "/contact", query: { topic: "academy" } }} className="font-semibold text-brand-red">
            {t("contactUs")}
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-start gap-3 text-brand-dark">
        <XCircle size={22} className="mt-0.5 shrink-0 text-brand-red" />
        <p>{t("statusFailed")}</p>
      </div>
      <label htmlFor="retry-phone" className="mt-6 mb-1 block text-sm font-medium text-brand-dark">
        {t("phone")}
      </label>
      <input
        id="retry-phone"
        type="tel"
        inputMode="tel"
        value={phone}
        onChange={(e) => setPhone(normalizePhone(e.target.value))}
        className="w-full rounded-lg border border-black/10 px-4 py-2.5 outline-none focus:border-brand-blue"
      />
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={retry}
          disabled={isPending}
          className="flex items-center gap-2 rounded-full bg-brand-red px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {isPending && <Loader2 size={16} className="animate-spin" />}
          {isPending ? t("retrying") : t("retry")}
        </button>
        <Link href={{ pathname: "/contact", query: { topic: "academy" } }} className="text-sm font-semibold text-brand-red">
          {t("contactUs")}
        </Link>
      </div>
    </div>
  );
}
