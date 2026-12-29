"use client";

import { useEffect, useRef, useState } from "react";
import { Timer } from "lucide-react";
import { saveQuizAnswersAction } from "@/lib/actions/academy";

const SAVE_DELAY_MS = 2000;
// How far this device's clock is from ours, by attempt. Kept from the first
// load: a page brought back with the back button carries an old `serverNow`.
const clockOffsets = new Map<string, number>();

// A test closing in several days needs no countdown.
const SHOW_CLOCK_SECONDS = 24 * 60 * 60;

/**
 * Lives inside a test's form: saves the answers as they change, counts down to
 * the end if there is one, and hands the form in when the time is up. Only a display:
 * the server has the start time and decides what counts.
 */
export default function TestTimer({
  attemptId,
  expiresAt,
  serverNow,
  label,
  timeUp,
  saved,
  notSaved,
}: {
  attemptId: string;
  /** Null: no time limit and no closing date. */
  expiresAt: string | null;
  serverNow: string;
  label: string;
  timeUp: string;
  saved: string;
  notSaved: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [seconds, setSeconds] = useState(() => (expiresAt ? secondsBetween(serverNow, expiresAt) : null));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    if (!clockOffsets.has(attemptId)) clockOffsets.set(attemptId, new Date(serverNow).getTime() - Date.now());
    const offset = clockOffsets.get(attemptId)!;

    let saving: ReturnType<typeof setTimeout> | undefined;
    const save = () => {
      saving = undefined;
      // Offline: the next change tries again, and handing in sends everything.
      saveQuizAnswersAction(new FormData(form)).then(
        () => setFailed(false),
        () => setFailed(true)
      );
    };
    const onInput = () => {
      clearTimeout(saving);
      saving = setTimeout(save, SAVE_DELAY_MS);
    };
    // Switching to another app or tab: phones may close the page without warning.
    const onHide = () => {
      if (document.visibilityState !== "hidden" || !saving) return;
      clearTimeout(saving);
      save();
    };
    const onSubmit = () => {
      clearTimeout(saving);
      saving = undefined;
      clearInterval(ticking);
    };
    const ticking = setInterval(() => {
      if (!expiresAt) return;
      const left = Math.max(0, Math.ceil((new Date(expiresAt).getTime() - (Date.now() + offset)) / 1000));
      setSeconds(left);
      if (left === 0) {
        clearInterval(ticking);
        // Unanswered questions must not block it.
        form.noValidate = true;
        form.requestSubmit();
      }
    }, 500);

    form.addEventListener("input", onInput);
    form.addEventListener("submit", onSubmit);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearTimeout(saving);
      clearInterval(ticking);
      form.removeEventListener("input", onInput);
      form.removeEventListener("submit", onSubmit);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [attemptId, expiresAt, serverNow]);

  const showClock = seconds !== null && seconds <= SHOW_CLOCK_SECONDS;
  const urgent = showClock && seconds <= 60;
  return (
    <div ref={ref} className={showClock || failed ? "sticky top-2 z-20 space-y-2 md:top-4" : ""}>
      {showClock && (
        <div
          role="timer"
          className={`flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold shadow-sm ${
            urgent ? "bg-brand-red text-white" : "bg-brand-dark text-white dark:bg-brand-blue"
          }`}
        >
          <Timer size={18} />
          {seconds === 0 ? (
            timeUp
          ) : (
            <>
              {label} <span className="tabular-nums">{clock(seconds)}</span>
            </>
          )}
        </div>
      )}
      {failed ? (
        <p role="alert" className="rounded-xl bg-brand-red px-4 py-2 text-center text-xs font-semibold text-white">
          {notSaved}
        </p>
      ) : (
        <p className="text-center text-xs text-brand-gray dark:text-white/60">{saved}</p>
      )}
    </div>
  );
}

function secondsBetween(from: string, to: string): number {
  return Math.max(0, Math.ceil((new Date(to).getTime() - new Date(from).getTime()) / 1000));
}

function clock(seconds: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const rest = `${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
  return hours ? `${hours}:${rest}` : rest;
}
