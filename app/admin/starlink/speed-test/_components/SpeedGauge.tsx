"use client";

import { useEffect, useRef } from "react";
import { useEased } from "./useEased";

export type GaugeMode = "idle" | "ping" | "download" | "upload" | "done" | "error";

// Fixed, speedtest-style scale: equal arc per step, so a 5 Mbps link and a
// 250 Mbps link both get a readable sweep, and the dial never has to
// rescale mid-test (the old auto-growing max made the needle jump back).
const STOPS = [0, 1, 5, 10, 25, 50, 100, 250, 500];
const SEGMENTS = STOPS.length - 1;

export function speedToFraction(mbps: number): number {
  if (!(mbps > 0)) return 0;
  for (let i = 1; i < STOPS.length; i++) {
    if (mbps <= STOPS[i]) return (i - 1 + (mbps - STOPS[i - 1]) / (STOPS[i] - STOPS[i - 1])) / SEGMENTS;
  }
  return 1;
}

// Sub-1 Mbps reads as an uninformative "0.1" — show kbps there instead.
export function formatSpeed(mbps: number): { value: string; unit: string } {
  if (mbps > 0 && mbps < 1) return { value: Math.round(mbps * 1000).toString(), unit: "kbps" };
  return { value: mbps >= 100 ? Math.round(mbps).toString() : mbps.toFixed(1), unit: "Mbps" };
}

const SIZE = 300;
const C = SIZE / 2;
const R = 116;
const START_DEG = 135;
const SWEEP_DEG = 270;
const TICKS = SEGMENTS * 5;

function polar(deg: number, radius: number) {
  const rad = (deg * Math.PI) / 180;
  return { x: C + radius * Math.cos(rad), y: C + radius * Math.sin(rad) };
}

const arcStart = polar(START_DEG, R);
const arcEnd = polar(START_DEG + SWEEP_DEG, R);
const ARC = `M ${arcStart.x} ${arcStart.y} A ${R} ${R} 0 1 1 ${arcEnd.x} ${arcEnd.y}`;

const TICK_LINES = Array.from({ length: TICKS + 1 }, (_, i) => {
  const deg = START_DEG + (SWEEP_DEG * i) / TICKS;
  const major = i % 5 === 0;
  const a = polar(deg, R - 18);
  const b = polar(deg, R - (major ? 28 : 23));
  return { a, b, major };
});

const LABELS = STOPS.map((stop, i) => ({ stop, ...polar(START_DEG + (SWEEP_DEG * i) / SEGMENTS, R - 42) }));

// Sparkline box, in the gap at the bottom of the dial.
const SPARK = { x: 96, y: 236, w: 108, h: 34 };
const SPARK_POINTS = 48;

const PALETTE: Record<"download" | "upload", [string, string]> = {
  download: ["#626fda", "#22d3ee"],
  upload: ["#e69c3f", "#e3484f"],
};

export default function SpeedGauge({
  mode,
  speed,
  children,
}: {
  mode: GaugeMode;
  // Mbps the dial should glide to.
  speed: number;
  // Center content (start button, live readout…), laid over the dial.
  children: React.ReactNode;
}) {
  const progressRef = useRef<SVGPathElement>(null);
  const glowRef = useRef<SVGPathElement>(null);
  const knobRef = useRef<SVGGElement>(null);
  const tickRefs = useRef<(SVGLineElement | null)[]>([]);
  const litRef = useRef(-1);
  const sparkLineRef = useRef<SVGPathElement>(null);
  const sparkAreaRef = useRef<SVGPathElement>(null);
  const samples = useRef<number[]>([]);

  const measuring = mode === "download" || mode === "upload";
  const tone = mode === "upload" ? "upload" : "download";

  const eased = useEased(speed, (v) => {
    const f = speedToFraction(v);
    progressRef.current?.setAttribute("stroke-dashoffset", String(1 - f));
    glowRef.current?.setAttribute("stroke-dashoffset", String(1 - f));
    const p = polar(START_DEG + SWEEP_DEG * f, R);
    knobRef.current?.setAttribute("transform", `translate(${p.x} ${p.y})`);
    knobRef.current?.setAttribute("opacity", f > 0.002 ? "1" : "0");
    // Only touch the ticks that change state.
    const lit = Math.floor(f * TICKS + 0.0001);
    if (lit !== litRef.current) {
      tickRefs.current.forEach((el, i) => el?.setAttribute("data-lit", i <= lit && f > 0 ? "1" : "0"));
      litRef.current = lit;
    }
  });

  // A new phase starts a new trace.
  useEffect(() => {
    samples.current = [];
    sparkLineRef.current?.setAttribute("d", "");
    sparkAreaRef.current?.setAttribute("d", "");
    if (!measuring) return;
    const id = window.setInterval(() => {
      const s = samples.current;
      s.push(eased.current);
      if (s.length > SPARK_POINTS) s.shift();
      const max = Math.max(...s, 0.001);
      const step = SPARK.w / (SPARK_POINTS - 1);
      const pts = s.map((v, i) => [SPARK.x + i * step, SPARK.y + SPARK.h - (v / max) * SPARK.h] as const);
      const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
      sparkLineRef.current?.setAttribute("d", line);
      const lastX = pts[pts.length - 1][0];
      sparkAreaRef.current?.setAttribute("d", `${line} L${lastX.toFixed(1)} ${SPARK.y + SPARK.h} L${SPARK.x} ${SPARK.y + SPARK.h} Z`);
    }, 110);
    return () => window.clearInterval(id);
  }, [measuring, mode, eased]);

  const [from, to] = PALETTE[tone];
  const running = mode === "ping" || measuring;

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[22rem]">
      {/* Soft halo behind the dial; breathes while a test runs. */}
      <div
        className={`st-halo pointer-events-none absolute inset-[12%] rounded-full blur-2xl transition-opacity duration-700 ${running ? "opacity-100" : "opacity-40"}`}
        style={{ background: `radial-gradient(circle, ${from}33 0%, ${to}10 55%, transparent 70%)` }}
      />

      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="relative h-full w-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id="st-grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" style={{ stopColor: from }} className="transition-[stop-color] duration-700" />
            <stop offset="100%" style={{ stopColor: to }} className="transition-[stop-color] duration-700" />
          </linearGradient>
          <linearGradient id="st-spark" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={to} stopOpacity="0.35" />
            <stop offset="100%" stopColor={to} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Orbit rings: slow counter-rotation while running. */}
        <g className={`st-orbit ${running ? "st-orbit-on" : ""}`}>
          <circle cx={C} cy={C} r={R + 24} fill="none" strokeWidth="1" strokeDasharray="2 10" className="stroke-brand-blue/30" />
        </g>
        <g className={`st-orbit-rev ${running ? "st-orbit-on" : ""}`}>
          <circle cx={C} cy={C} r={R + 32} fill="none" strokeWidth="1" strokeDasharray="40 220" strokeLinecap="round" stroke={to} opacity="0.5" />
        </g>

        {/* Track */}
        <path d={ARC} fill="none" strokeWidth="14" strokeLinecap="round" className="stroke-black/[0.06] dark:stroke-white/10" />
        {/* Glow + progress share one path; pathLength=1 makes the dash offset the fraction. */}
        <path ref={glowRef} d={ARC} pathLength={1} strokeDasharray="1" fill="none" strokeWidth="30" strokeLinecap="round" stroke="url(#st-grad)" opacity="0.16" />
        <path ref={progressRef} d={ARC} pathLength={1} strokeDasharray="1" fill="none" strokeWidth="14" strokeLinecap="round" stroke="url(#st-grad)" />

        {/* Ticks */}
        {TICK_LINES.map((t, i) => (
          <line
            key={i}
            ref={(el) => {
              tickRefs.current[i] = el;
            }}
            x1={t.a.x}
            y1={t.a.y}
            x2={t.b.x}
            y2={t.b.y}
            strokeWidth={t.major ? 2 : 1}
            strokeLinecap="round"
            data-lit="0"
            className="st-tick stroke-black/20 dark:stroke-white/20"
            style={{ ["--st-lit" as string]: to }}
          />
        ))}
        {LABELS.map((l) => (
          <text
            key={l.stop}
            x={l.x}
            y={l.y}
            textAnchor="middle"
            dominantBaseline="middle"
            className="fill-brand-gray/70 text-[10px] font-medium tabular-nums dark:fill-white/40"
          >
            {l.stop}
          </text>
        ))}

        {/* Live trace of this phase */}
        <path ref={sparkAreaRef} fill="url(#st-spark)" />
        <path ref={sparkLineRef} fill="none" stroke={to} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />

        {/* Knob at the tip of the arc */}
        <g ref={knobRef} opacity="0">
          <circle r="15" fill={to} opacity="0.25" className={measuring ? "st-knob-pulse" : ""} />
          <circle r="7" className="fill-white dark:fill-brand-dark" stroke={to} strokeWidth="3" />
        </g>
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pb-[6%]">{children}</div>
    </div>
  );
}
