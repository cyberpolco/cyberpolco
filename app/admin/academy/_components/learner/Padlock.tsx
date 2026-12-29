import { useId } from "react";

/**
 * A padlock inside a safe's dial. The dial turns one notch per second when
 * `notch` goes up, and is still when it's null. Motion is in globals.css.
 */
export default function Padlock({ open, notch }: { open: boolean; notch: number | null }) {
  const id = useId();
  const accent = open ? "text-status-good" : "text-brand-yellow";
  return (
    <div aria-hidden="true" className={`relative h-44 w-44 shrink-0 transition-colors duration-500 sm:h-52 sm:w-52 ${accent}`}>
      <span className="lock-glow absolute inset-3 rounded-full bg-current opacity-25 blur-2xl" />
      <svg viewBox="0 0 200 200" className="relative h-full w-full">
        <defs>
          <linearGradient id={`${id}body`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffd08a" />
            <stop offset="0.45" stopColor="#e69c3f" />
            <stop offset="1" stopColor="#a8641a" />
          </linearGradient>
          <linearGradient id={`${id}steel`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#8f97b8" />
            <stop offset="0.4" stopColor="#ffffff" />
            <stop offset="1" stopColor="#7a82a6" />
          </linearGradient>
          <clipPath id={`${id}clip`}>
            <rect x="62" y="90" width="76" height="62" rx="16" />
          </clipPath>
        </defs>

        <circle cx="100" cy="100" r="97" fill="#0f1220" stroke="#ffffff" strokeOpacity="0.12" />
        {/* 60 notches, one per second. */}
        <g className="lock-dial" style={{ transform: `rotate(${(notch ?? 0) * 6}deg)` }}>
          <circle cx="100" cy="100" r="86" fill="none" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="6" pathLength="60" strokeDasharray="0.16 0.84" strokeDashoffset="0.08" />
          <circle cx="100" cy="100" r="84" fill="none" stroke="currentColor" strokeWidth="11" pathLength="12" strokeDasharray="0.06 0.94" strokeDashoffset="0.03" />
        </g>
        <path d="M100 6 L106 -3 L94 -3 Z" transform="translate(0 6)" fill="#e3484f" />
        <circle cx="100" cy="100" r="70" fill="#1a1f36" stroke="#ffffff" strokeOpacity="0.1" />

        <g className={open ? "lock-body-open" : undefined}>
          <path
            d="M78 96 V74 a22 22 0 0 1 44 0 V122"
            fill="none"
            stroke={`url(#${id}steel)`}
            strokeWidth="11"
            strokeLinecap="round"
            className={`lock-shackle ${open ? "lock-shackle-open" : ""}`}
          />
          <rect x="62" y="90" width="76" height="62" rx="16" fill={`url(#${id}body)`} />
          <rect x="63.5" y="91.5" width="73" height="59" rx="14.5" fill="none" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.5" />
          <g clipPath={`url(#${id}clip)`}>
            <rect x="30" y="80" width="18" height="84" fill="#ffffff" opacity="0.4" className="lock-shine" />
          </g>
          <circle cx="100" cy="115" r="8" fill="#0f1220" />
          <path d="M97 118 h6 l3 16 h-12 Z" fill="#0f1220" />
        </g>
      </svg>
    </div>
  );
}
