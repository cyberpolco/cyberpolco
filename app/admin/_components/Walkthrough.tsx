"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { unstable_rethrow, usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { finishWalkthroughAction } from "@/lib/actions/onboarding";
import { placeCard, type Box } from "@/lib/onboarding/place-card";
import type { WalkthroughStep } from "@/lib/onboarding/steps";
import LanguageToggle from "./LanguageToggle";
import { setPhoneMenu } from "./MobileNav";
import { usePortalI18n } from "./PortalI18n";

const PADDING = 6;
// How long a page may take to show what the step is about. After that the card
// shows without it: nobody may get stuck here.
const GIVE_UP_MS = 1500;
const RESCROLL_MS = 400;
const VEIL = "fixed bg-black/40 backdrop-blur-sm";

type Layout = { index: number; box: Box | null; card: { left: number; top: number } };

/** The menu entry or page section a step is about, if it's showing. */
function findTarget(step: WalkthroughStep): Element | undefined {
  const name = step.section ?? step.menu ?? step.page;
  if (!name) return undefined;
  const area = step.section ? "main" : "[data-tour-menu]";
  return [...document.querySelectorAll(`${area} [data-tour="${name}"], ${area} a[href="${name}"]`)].find(
    (el) => el.getBoundingClientRect().width > 0 // the menu exists twice: for phones and computers
  );
}

/**
 * Shown once, at first login: opens each page in turn and points at its menu
 * entry or a part of it, with the rest blurred. There is deliberately no way to
 * close it: the layout makes the portal inert until the last step is saved.
 */
export default function Walkthrough({
  steps,
  showLanguage,
  hasBottomNav,
}: {
  steps: WalkthroughStep[];
  showLanguage: boolean;
  // Students' menu is always in view on phones: no need to open the other one.
  hasBottomNav: boolean;
}) {
  const t = usePortalI18n().t.walkthrough;
  const router = useRouter();
  const pathname = usePathname();
  const [index, setIndex] = useState(0);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const card = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = steps[index];
  const isLast = index === steps.length - 1;
  const current = layout?.index === index ? layout : null;
  const visible = current !== null;

  // Also has screen readers read each new step.
  useEffect(() => {
    if (visible) heading.current?.focus({ preventScroll: true });
  }, [index, visible]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("overflow-hidden"); // no scrolling behind it, except by the walkthrough
    return () => {
      root.classList.remove("overflow-hidden");
      setPhoneMenu(false);
    };
  }, []);

  useEffect(() => {
    const inMenu = !step.section && Boolean(step.menu ?? step.page);
    setPhoneMenu(inMenu && !hasBottomNav);
  }, [step, hasBottomNav]);

  // Follows the target: pages load, submenus open and screens turn.
  useEffect(() => {
    const started = performance.now();
    let scrolledAt = -Infinity;
    let frame = requestAnimationFrame(function follow(now) {
      frame = requestAnimationFrame(follow);
      const target = findTarget(step);
      const view = { width: document.documentElement.clientWidth, height: window.innerHeight };
      let box: Box | null = null;
      if (target) {
        const r = target.getBoundingClientRect();
        const outOfView = r.top < 0 || r.bottom > view.height;
        // Parts of a page start in the middle, clear of the phone's bottom bar.
        const centreFirst = Boolean(step.section) && scrolledAt === -Infinity;
        if ((outOfView || centreFirst) && now - scrolledAt > RESCROLL_MS) {
          scrolledAt = now;
          target.scrollIntoView({ block: step.section ? "center" : "nearest", behavior: "instant" });
          return;
        }
        const left = Math.max(0, r.left - PADDING);
        const top = Math.max(0, r.top - PADDING);
        box = {
          left,
          top,
          width: Math.min(view.width, r.right + PADDING) - left,
          height: Math.max(0, Math.min(view.height, r.bottom + PADDING) - top),
        };
      } else if ((step.section ?? step.menu ?? step.page) && now - started < GIVE_UP_MS) {
        return;
      }
      if (!card.current) return;
      const size = { width: card.current.offsetWidth, height: card.current.offsetHeight };
      const next: Layout = { index, box, card: placeCard(box, size, view) };
      setLayout((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    });
    return () => cancelAnimationFrame(frame);
  }, [step, index]);

  // In a transition, so a step appears together with its page.
  function goTo(to: number) {
    const { page } = steps[to];
    startTransition(() => {
      if (page && page !== pathname) router.push(page);
      setIndex(to);
    });
  }

  function finish() {
    setFailed(false);
    startTransition(async () => {
      try {
        await finishWalkthroughAction();
      } catch (err) {
        unstable_rethrow(err); // its redirect
        setFailed(true);
      }
    });
  }

  const box = current?.box;
  return (
    <div className="fixed inset-0 z-[120]">
      {box ? (
        <>
          <div className={`${VEIL} inset-x-0 top-0`} style={{ height: box.top }} />
          <div className={`${VEIL} inset-x-0 bottom-0`} style={{ top: box.top + box.height }} />
          <div className={`${VEIL} left-0`} style={{ top: box.top, height: box.height, width: box.left }} />
          <div className={`${VEIL} right-0`} style={{ top: box.top, height: box.height, left: box.left + box.width }} />
          <div aria-hidden className="fixed rounded-lg ring-4 ring-brand-yellow" style={box} />
        </>
      ) : (
        <div className={`${VEIL} inset-0`} />
      )}

      <div
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-labelledby="walkthrough-title"
        aria-describedby="walkthrough-body"
        style={current?.card}
        className={`fixed max-h-[calc(100dvh-2rem)] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:bg-brand-dark-2 ${
          visible ? "" : "invisible"
        }`}
      >
        <div className="flex min-h-8 items-center justify-between gap-3">
          <p className="text-xs font-semibold text-brand-blue dark:text-white/70">{t.step(index + 1, steps.length)}</p>
          {showLanguage && <LanguageToggle />}
        </div>
        <div aria-hidden className="mt-2 flex gap-1">
          {steps.map((s, i) => (
            <span
              key={s.title}
              className={`h-1 flex-1 rounded-full ${i <= index ? "bg-brand-blue" : "bg-black/10 dark:bg-white/15"}`}
            />
          ))}
        </div>
        <h2
          id="walkthrough-title"
          ref={heading}
          tabIndex={-1}
          className="mt-4 font-display text-lg font-bold text-brand-dark outline-none dark:text-white"
        >
          {step.title}
        </h2>
        <p id="walkthrough-body" className="mt-1.5 text-sm leading-relaxed text-brand-gray dark:text-white/70">
          {step.body}
        </p>
        {failed && (
          <p role="alert" className="mt-3 text-sm text-status-critical">
            {t.failed}
          </p>
        )}
        <div className="mt-5 flex items-center justify-between gap-3">
          {index > 0 ? (
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              disabled={pending}
              className="flex min-h-11 items-center gap-2 rounded-full border border-black/10 px-4 text-sm font-semibold text-brand-dark disabled:opacity-50 dark:border-white/15 dark:text-white"
            >
              <ArrowLeft size={16} aria-hidden /> {t.back}
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => (isLast ? finish() : goTo(index + 1))}
            disabled={pending}
            className="flex min-h-11 items-center gap-2 rounded-full bg-brand-red px-5 text-sm font-semibold text-white disabled:opacity-70"
          >
            {isLast ? t.finish : t.next}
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
