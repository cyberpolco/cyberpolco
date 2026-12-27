import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { ExternalLink } from "lucide-react";
import AgreeForm from "@/app/admin/_components/AgreeForm";
import LanguageToggle from "@/app/admin/_components/LanguageToggle";
import { logoutAction } from "@/lib/actions/auth";
import { getSession, leaveEndedSession } from "@/lib/auth/rbac";
import { getPortalI18n } from "@/lib/i18n/portal";
import { pendingAgreement, TERMS_PATH, TERMS_VERSION } from "@/lib/policy/agreement";

export const metadata: Metadata = { title: "Conditions d'utilisation / Terms of Use" };

/** Learners agree here once, unless they already did on the sign-up form. */
export default async function LearnerTermsPage() {
  const session = await getSession();
  if (!session) return leaveEndedSession();
  if (pendingAgreement(session)?.path !== TERMS_PATH) redirect("/admin/dashboard");
  const { locale, t } = await getPortalI18n();

  const documents = [
    { href: `/${locale}/terms`, label: t.terms.termsLink },
    { href: `/${locale}/refunds`, label: t.terms.refundsLink },
  ];

  return (
    <div className="px-4 py-8 sm:py-12">
      <article className="mx-auto w-full max-w-2xl rounded-2xl border border-black/5 bg-white p-6 shadow-sm sm:p-10 dark:border-white/10 dark:bg-brand-dark-2">
        <div className="flex items-center justify-between gap-4">
          <Image src="/images/logo-mark.png" alt="Cyber PolCo" width={64} height={64} className="h-14 w-14 object-contain" />
          <LanguageToggle />
        </div>
        <h1 className="mt-5 font-display text-xl font-bold text-brand-dark sm:text-2xl dark:text-white">{t.terms.title}</h1>
        <p className="mt-2 text-sm text-brand-gray dark:text-white/70">{t.terms.intro}</p>
        <ul className="mt-5 space-y-3">
          {documents.map(({ href, label }) => (
            <li key={href}>
              <a
                href={href}
                target="_blank"
                rel="noopener"
                className="flex items-center justify-between gap-3 rounded-xl border border-black/10 px-4 py-3 text-sm font-semibold text-brand-blue hover:border-brand-blue dark:border-white/15 dark:text-white"
              >
                {label}
                <ExternalLink size={16} aria-hidden className="shrink-0" />
              </a>
            </li>
          ))}
        </ul>
        <h2 className="mt-6 text-sm font-bold text-brand-dark dark:text-white">{t.terms.keyPointsTitle}</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-brand-gray dark:text-white/70">
          {t.terms.keyPoints.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        <AgreeForm
          version={TERMS_VERSION}
          label={t.terms.agree}
          buttonLabel={t.terms.continue}
          pendingLabel={t.terms.saving}
        />
      </article>
      <form action={logoutAction} className="mt-5 text-center">
        <button type="submit" className="text-sm font-medium text-brand-gray underline dark:text-white/60">
          {t.chrome.logout}
        </button>
      </form>
    </div>
  );
}
