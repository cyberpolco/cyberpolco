"use client";

import { useEffect, useRef, useState } from "react";
import { Timer } from "lucide-react";
import { saveQuizAnswersAction } from "@/lib/actions/academy";

const SAVE_DELAY_MS = 2000;
// How far this device's clock is from ours, by attempt. Kept from the first
// load: a page brought back with the back button carries an old `serverNow`.
const clockOffsets = new Map<string, number>();

/**
 * Countdown of a timed test. Lives inside the test's form: saves the answers
 * as they change and hands the form in when the time is up. Only a display:
 * the server has the start time and decides what counts.
 */
export default function TestTimer({
  attemptId,
  expiresAt,
  serverNow,
  label,
  timeUp,
}: {
  attemptId: string;
  expiresAt: string;
  serverNow: string;
  label: string;
  timeUp: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [seconds, setSeconds] = useState(() => secondsBetween(serverNow, expiresAt));

  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    if (!clockOffsets.has(attemptId)) clockOffsets.set(attemptId, new Date(serverNow).getTime() - Date.now());
    const offset = clockOffsets.get(attemptId)!;

    let saving: ReturnType<typeof setTimeout> | undefined;
    const onInput = () => {
      clearTimeout(saving);
      saving = setTimeout(() => {
        // Offline: the next change tries again, and handing in sends everything.
        saveQuizAnswersAction(new FormData(form)).catch(() => {});
      }, SAVE_DELAY_MS);
    };
    const onSubmit = () => {
      clearTimeout(saving);
      clearInterval(ticking);
    };
    const ticking = setInterval(() => {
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
    return () => {
      clearTimeout(saving);
      clearInterval(ticking);
      form.removeEventListener("input", onInput);
      form.removeEventListener("submit", onSubmit);
    };
  }, [attemptId, expiresAt, serverNow]);

  const urgent = seconds <= 60;
  return (
    <div
      ref={ref}
      role="timer"
      className={`sticky top-2 z-20 flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold shadow-sm md:top-4 ${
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
