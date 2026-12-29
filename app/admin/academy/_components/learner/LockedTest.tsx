"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CalendarX2, DoorOpen, FileQuestion, Repeat, Timer } from "lucide-react";
import { usePortalI18n } from "@/app/admin/_components/PortalI18n";
import { useHasMounted } from "@/components/ui/useHasMounted";
import { splitCountdown } from "@/lib/academy/countdown";
import Padlock from "./Padlock";
import { SITE_TIME_ZONE } from "@/lib/utils/date-format";

// How far this device's clock is from ours. A page brought back with the back
// button carries an old `serverNow`, which only makes this smaller: keep the largest.
let clockOffset = -Infinity;
// Time to see the lock open before the page changes.
const UNLOCK_MS = 1400;

const secondsUntil = (iso: string, now: number) => Math.max(0, Math.ceil((new Date(iso).getTime() - now) / 1000));

/**
 * A test that isn't open yet: when it opens, counting down, and what to expect.
 * Only a display: the server decides when it's open.
 */
export default function LockedTest({
  label,
  title,
  opensAt,
  closesAt,
  serverNow,
  minutes,
  attempts,
  questions,
}: {
  label?: string;
  title?: string;
  /** Null: not scheduled yet. */
  opensAt: string | null;
  /** Null: it never closes. */
  closesAt: string | null;
  serverNow: string;
  /** Time limit, if any. */
  minutes: number | null;
  attempts: number;
  questions: number;
}) {
  const { locale, t } = usePortalI18n();
  const l = t.quiz.locked;
  const router = useRouter();
  const mounted = useHasMounted();
  const first = opensAt ? secondsUntil(opensAt, new Date(serverNow).getTime()) : 0;
  const [left, setLeft] = useState(first);
  // How many notches the dial has turned since the page opened.
  const [start] = useState(first);
  const opening = opensAt !== null && left === 0;

  useEffect(() => {
    if (!opensAt) return;
    clockOffset = Math.max(clockOffset, new Date(serverNow).getTime() - Date.now());
    let refreshing: ReturnType<typeof setTimeout> | undefined;
    const ticking = setInterval(() => {
      const now = secondsUntil(opensAt, Date.now() + clockOffset);
      setLeft(now);
      if (now === 0) {
        clearInterval(ticking);
        refreshing = setTimeout(() => router.refresh(), UNLOCK_MS);
      }
    }, 1000);
    return () => {
      clearInterval(ticking);
      clearTimeout(refreshing);
    };
  }, [opensAt, serverNow, router]);

  const time = splitCountdown(left);
  const units = (["days", "hours", "minutes", "seconds"] as const).filter((u) => u !== "days" || time.days > 0);
  const inZone = (iso: string, timeZone?: string) =>
    new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
      timeZone,
    }).format(new Date(iso));
  // Also on their own clock, for students in another time zone.
  const both = (iso: string) => {
    const siteTime = inZone(iso, SITE_TIME_ZONE);
    const ownTime = mounted ? inZone(iso) : siteTime;
    return ownTime === siteTime ? siteTime : `${siteTime} · ${l.yourTime(ownTime)}`;
  };

  const facts = [
    ...(opensAt ? [{ icon: CalendarClock, name: l.opensOn, value: both(opensAt), wide: true }] : []),
    ...(closesAt ? [{ icon: CalendarX2, name: l.closesOn, value: both(closesAt), wide: true }] : []),
    { icon: Timer, name: l.timeToAnswer, value: minutes ? t.quiz.minutes(minutes) : l.noLimit },
    ...(closesAt ? [] : [{ icon: DoorOpen, name: l.closes, value: l.neverCloses }]),
    { icon: Repeat, name: l.attempts, value: String(attempts) },
    ...(questions > 0 ? [{ icon: FileQuestion, name: l.questions, value: String(questions) }] : []),
  ];

  return (
    <section className="logo-surface relative mt-4 overflow-hidden rounded-3xl border-4 border-brand-dark-2 p-5 text-white sm:p-8">
      <div className="relative flex flex-col items-center gap-6 text-center lg:flex-row lg:gap-10 lg:text-left">
        <Padlock open={opening} notch={opensAt ? start - left : null} />

        <div className="w-full min-w-0 flex-1">
          {label && <p className="text-xs font-semibold uppercase tracking-wide text-white/70">{label}</p>}
          {title && <h3 className="text-lg font-bold leading-snug">{title}</h3>}

          {opensAt ? (
            <div className={label || title ? "mt-3" : ""}>
              <p className="text-sm font-semibold text-brand-yellow">{opening ? l.opening : l.opensIn}</p>
              <div role="timer" className="mt-2 flex justify-center gap-1.5 sm:gap-2 lg:justify-start">
                {units.map((unit) => (
                  <div
                    key={unit}
                    className="min-w-0 max-w-20 flex-1 overflow-hidden rounded-2xl border border-white/10 bg-black/40 px-0.5 py-2.5 text-center"
                  >
                    {/* A new key each time the number changes makes it slide in. */}
                    <span key={time[unit]} className="lock-digit block text-2xl font-bold tabular-nums sm:text-3xl">
                      {String(time[unit]).padStart(2, "0")}
                    </span>
                    <span className="block text-[10px] text-white/70 sm:text-[11px]">{l[unit](time[unit])}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className={label || title ? "mt-3" : ""}>
              <p className="font-semibold text-brand-yellow">{t.quiz.notScheduled}</p>
              <p className="mt-1 text-sm text-white/80">{t.quiz.notScheduledLong}</p>
            </div>
          )}
        </div>
      </div>

      <dl className="relative mt-6 grid grid-cols-2 gap-2 text-left lg:grid-cols-4">
        {facts.map(({ icon: Icon, name, value, wide }) => (
          <div
            key={name}
            className={`flex items-start gap-2.5 rounded-2xl border border-white/10 bg-black/40 p-3 ${wide ? "col-span-2 lg:col-span-4" : ""}`}
          >
            <Icon size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-brand-yellow" />
            <div className="min-w-0">
              <dt className="text-xs text-white/70">{name}</dt>
              <dd className="text-sm font-semibold first-letter:uppercase">{value}</dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}
