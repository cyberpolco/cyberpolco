// Circular progress indicator for learner views. Pure SVG, no client JS.
export default function ProgressRing({
  percent,
  size = 56,
  stroke = 6,
  className = "",
}: {
  percent: number;
  size?: number;
  stroke?: number;
  className?: string;
}) {
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));
  const done = clamped === 100;

  return (
    <div
      className={`relative shrink-0 ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${clamped}% complete`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-black/5 dark:stroke-white/10"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped / 100)}
          className={`transition-[stroke-dashoffset] duration-500 ${done ? "stroke-status-good" : "stroke-brand-blue"}`}
        />
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center font-semibold tabular-nums text-brand-dark dark:text-white"
        style={{ fontSize: Math.max(11, size * 0.24) }}
      >
        {clamped}%
      </span>
    </div>
  );
}
