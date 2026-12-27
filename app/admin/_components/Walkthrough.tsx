"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { finishWalkthroughAction } from "@/lib/actions/onboarding";
import LanguageToggle from "./LanguageToggle";
import { usePortalI18n } from "./PortalI18n";

/**
 * Shown once, at first login. There is deliberately no way to close it: the
 * layout makes the page behind it inert until the last step is saved.
 */
export default function Walkthrough({
  steps,
  showLanguage,
}: {
  steps: { title: string; body: string; places: string[] }[];
  showLanguage: boolean;
}) {
  const t = usePortalI18n().t.walkthrough;
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const step = steps[index];
  const isLast = index === steps.length - 1;

  // Also has screen readers read each new step.
  useEffect(() => heading.current?.focus(), [index]);

  // The page behind must not scroll either.
  useEffect(() => {
    document.documentElement.classList.add("overflow-hidden");
    return () => document.documentElement.classList.remove("overflow-hidden");
  }, []);

  function next() {
    if (!isLast) return setIndex(index + 1);
    setFailed(false);
    startTransition(async () => {
      try {
        await finishWalkthroughAction();
      } catch (err) {
        unstable_rethrow(err); // the redirect to the login page
        setFailed(true);
      }
    });
  }

  return (
    <div className="fixed inset-0 z-[120] flex overflow-y-auto bg-black/40 p-4 backdrop-blur-md">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="walkthrough-title"
        aria-describedby="walkthrough-body"
        className="fb-dialog-panel m-auto w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl sm:p-8 dark:bg-brand-dark-2"
      >
        <div className="flex items-center justify-between gap-4">
          <Image src="/images/logo-mark.png" alt="Cyber PolCo" width={48} height={48} className="h-11 w-11 object-contain" />
          {showLanguage && <LanguageToggle />}
        </div>

        <p className="mt-5 text-xs font-semibold text-brand-blue dark:text-white/70">{t.step(index + 1, steps.length)}</p>
        <div aria-hidden className="mt-2 flex gap-1">
          {steps.map((s, i) => (
            <span
              key={s.title}
              className={`h-1 flex-1 rounded-full transition-colors ${i <= index ? "bg-brand-blue" : "bg-black/10 dark:bg-white/15"}`}
            />
          ))}
        </div>

        {/* Tall enough for the longest step, so the buttons stay put. */}
        <div className="mt-5 min-h-52 sm:min-h-44">
          <h2
            id="walkthrough-title"
            ref={heading}
            tabIndex={-1}
            className="font-display text-xl font-bold text-brand-dark outline-none dark:text-white"
          >
            {step.title}
          </h2>
          <p id="walkthrough-body" className="mt-2 text-sm leading-relaxed text-brand-gray dark:text-white/70">
            {step.body}
          </p>
          {step.places.length > 0 && (
            <p className="mt-4 flex flex-wrap items-center gap-2 text-xs text-brand-gray dark:text-white/60">
              {t.where}
              {step.places.map((place) => (
                <span
                  key={place}
                  className="rounded-full bg-brand-blue/10 px-3 py-1 font-semibold text-brand-blue dark:bg-white/10 dark:text-white"
                >
                  {place}
                </span>
              ))}
            </p>
          )}
        </div>

        {failed && (
          <p role="alert" className="mb-3 text-sm text-status-critical">
            {t.failed}
          </p>
        )}
        <div className="flex items-center justify-between gap-3">
          {index > 0 ? (
            <button
              type="button"
              onClick={() => setIndex(index - 1)}
              disabled={pending}
              className="flex min-h-11 items-center gap-2 rounded-full border border-black/10 px-5 text-sm font-semibold text-brand-dark disabled:opacity-50 dark:border-white/15 dark:text-white"
            >
              <ArrowLeft size={16} aria-hidden /> {t.back}
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={next}
            disabled={pending}
            className="flex min-h-11 items-center gap-2 rounded-full bg-brand-red px-6 text-sm font-semibold text-white disabled:opacity-70"
          >
            {pending ? t.saving : isLast ? t.finish : t.next}
            {pending ? (
              <Loader2 size={16} aria-hidden className="animate-spin" />
            ) : (
              !isLast && <ArrowRight size={16} aria-hidden />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
