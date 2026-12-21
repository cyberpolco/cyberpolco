"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const DEFAULT_WORDS = ["LAM", "MAYU", "KIZA", "DJO", "ILO", "FLO"];
const SCRAMBLE_CHARS = "@#$%&01";
const LETTER_STEP_MS = 220;
const SCRAMBLE_TICK_MS = 55;
const HOLD_MS = 1300;
const TRANSITION_MS = 400;

function randomChar() {
  return SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
}

function buildDisplay(word: string, revealed: number) {
  return word
    .split("")
    .map((letter, i) => (i < revealed || letter === " " ? letter : randomChar()))
    .join("");
}

// Fixed symbols for the first frame: random ones would differ between the
// server's HTML and the browser's first render (a hydration mismatch).
function firstFrame(word: string) {
  return word
    .split("")
    .map((letter, i) => (letter === " " ? letter : SCRAMBLE_CHARS[i % SCRAMBLE_CHARS.length]))
    .join("");
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false
  );
}

export default function DecryptWordCycler({
  words = DEFAULT_WORDS,
  startIndex = 0,
  className = "",
}: {
  words?: string[];
  startIndex?: number;
  className?: string;
}) {
  // An ever-incrementing counter, not `cycle % words.length`: with a
  // single-word pool that modulo is always 0, and the key below would never
  // change, which would freeze the animation after just one pass.
  const [cycle, setCycle] = useState(startIndex);

  // The key mounts a new word each cycle, so every pass starts from scratch.
  return (
    <DecryptWord key={cycle} word={words[cycle % words.length]} setCycle={setCycle} className={className} />
  );
}

function DecryptWord({
  word,
  setCycle,
  className,
}: {
  word: string;
  setCycle: React.Dispatch<React.SetStateAction<number>>;
  className: string;
}) {
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(() => firstFrame(word));
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (reduceMotion) {
      const t = setTimeout(() => setCycle((c) => c + 1), HOLD_MS + 1000);
      return () => clearTimeout(t);
    }

    let revealed = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const scrambleInterval = setInterval(() => {
      setDisplay(buildDisplay(word, revealed));
    }, SCRAMBLE_TICK_MS);

    word.split("").forEach((_, i) => {
      timers.push(
        setTimeout(() => {
          revealed = i + 1;
          setDisplay(buildDisplay(word, revealed));
        }, (i + 1) * LETTER_STEP_MS)
      );
    });

    const revealDuration = word.length * LETTER_STEP_MS;

    timers.push(
      setTimeout(() => {
        clearInterval(scrambleInterval);
        setDisplay(word);
      }, revealDuration),
      setTimeout(() => setLeaving(true), revealDuration + HOLD_MS),
      setTimeout(() => setCycle((c) => c + 1), revealDuration + HOLD_MS + TRANSITION_MS)
    );

    return () => {
      clearInterval(scrambleInterval);
      timers.forEach(clearTimeout);
    };
  }, [word, reduceMotion, setCycle]);

  return (
    <span
      aria-hidden="true"
      className={`decrypt-word inline-block min-w-[3ch] font-mono tracking-[0.15em] ${
        leaving ? "decrypt-word-out" : "decrypt-word-in"
      } ${className}`}
    >
      {reduceMotion ? word : display}
    </span>
  );
}
