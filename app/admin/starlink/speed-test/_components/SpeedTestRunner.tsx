"use client";

import { useEffect, useRef, useState } from "react";
import { Activity, ArrowDown, ArrowUp, Check, Download, RotateCcw } from "lucide-react";
import {
  computeMbps,
  createRollingThroughput,
  generateRandomPayload,
  MAX_UPLOAD_CHUNK_BYTES,
  MIN_UPLOAD_CHUNK_BYTES,
  TEST_DURATION_MS,
} from "@/lib/speedtest";
import { usePortalI18n } from "@/app/admin/_components/PortalI18n";
import SpeedGauge, { formatSpeed } from "./SpeedGauge";
import { useEased } from "./useEased";
import { deliverResultImage, renderResultImage } from "./shareResultImage";

type Phase = "idle" | "ping" | "download" | "upload" | "done" | "error";

// Each of download/upload runs 3 concurrent streams and sums their
// throughput, the same technique fast.com/speedtest.net use — it measures
// true available bandwidth (a single stream under-fills the pipe on
// high-latency links like Starlink). Each stream runs for a fixed duration
// rather than a fixed byte count (see TEST_DURATION_MS) so total test time
// stays predictable instead of scaling inversely with how slow the link
// is. Ping still averages 3 sequential round-trips since it measures
// latency, not throughput.
const TEST_RUNS = 3;

// Reports each round-trip as it lands (onSample) so the ping dial can move
// three times during the phase instead of jumping straight from "—" to the
// final average once all three round-trips are done.
async function measurePing(onSample: (ms: number) => void): Promise<number> {
  const samples: number[] = [];
  for (let i = 0; i < 3; i++) {
    const start = performance.now();
    const res = await fetch(`/api/speedtest/ping?_=${Date.now()}-${i}`, { cache: "no-store" });
    if (!res.ok) throw new Error("ping failed");
    const sample = performance.now() - start;
    samples.push(sample);
    onSample(Math.round(sample));
  }
  return Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);
}

// Reads the response body as it streams in (rather than awaiting the whole
// thing at once) so onProgress can report live byte counts instead of only
// a single number at the very end. Reports raw bytes (not Mbps) so the
// caller can sum bytes across concurrent streams before computing Mbps. The
// server streams indefinitely (see the download route), so `signal` is what
// actually bounds this to TEST_DURATION_MS — an abort is the normal, expected
// way this loop ends, not a failure.
async function measureDownloadOnce(
  runIndex: number,
  onProgress: (bytes: number) => void,
  signal: AbortSignal
): Promise<number> {
  let bytesReceived = 0;
  try {
    // The whole thing — including the initial fetch — has to be inside this
    // try, not just the read loop: on a slow/high-latency link the abort can
    // fire before fetch() even resolves a response, and that throws too.
    const res = await fetch(`/api/speedtest/download?_=${Date.now()}-${runIndex}`, { cache: "no-store", signal });
    if (!res.ok || !res.body) throw new Error("download failed");

    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytesReceived += value?.byteLength ?? 0;
      onProgress(bytesReceived);
    }
  } catch (err) {
    if (!signal.aborted) throw err;
  }
  return bytesReceived;
}

// `deadline` hard-caps this request the same way download's AbortController
// caps each read loop: the chunk-sizing estimate below is only ever a guess
// from the previous chunk's rate, and a link that suddenly degrades
// mid-chunk (the Starlink case this test is for) can otherwise blow well
// past TEST_DURATION_MS waiting for one oversized chunk to finish. On
// timeout, whatever bytes made it through before the deadline still count
// as this chunk's contribution rather than failing the whole run.
function uploadChunk(bytes: number, deadline: number, onProgress: (loaded: number) => void): Promise<number> {
  return new Promise((resolve, reject) => {
    const payload = generateRandomPayload(bytes);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/speedtest/upload");
    let loaded = 0;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        loaded = e.loaded;
        onProgress(loaded);
      }
    };
    xhr.timeout = Math.max(1, deadline - performance.now());
    xhr.ontimeout = () => {
      xhr.abort();
      resolve(loaded);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(payload.byteLength);
      } else {
        reject(new Error("upload failed"));
      }
    };
    xhr.onerror = () => reject(new Error("upload failed"));
    xhr.send(new Blob([payload.buffer as ArrayBuffer]));
  });
}

// fetch() has no cross-browser way to stream a request body progressively,
// so this sends repeated chunks instead, one after another, until
// `deadline` passes — the sequence stands in for one "stream" the same way
// a single long-lived download connection does. Each chunk is sized from
// the previous chunk's measured rate and the time remaining, starting at
// MIN_UPLOAD_CHUNK_BYTES: a fixed chunk size would either overshoot the
// deadline badly on a slow/degraded link (the Starlink case this test is
// for) or, sized small enough to avoid that, waste the budget on per-request
// overhead on a fast one.
async function measureUploadOnce(deadline: number, onProgress: (bytes: number) => void): Promise<number> {
  let totalSent = 0;
  let chunkBytes = MIN_UPLOAD_CHUNK_BYTES;
  while (performance.now() < deadline) {
    const chunkStart = performance.now();
    const sentInChunk = await uploadChunk(chunkBytes, deadline, (loaded) => onProgress(totalSent + loaded));
    totalSent += sentInChunk;
    onProgress(totalSent);

    const chunkSeconds = (performance.now() - chunkStart) / 1000;
    const bytesPerSecond = chunkSeconds > 0 ? sentInChunk / chunkSeconds : sentInChunk;
    const remainingSeconds = (deadline - performance.now()) / 1000;
    chunkBytes = Math.min(
      MAX_UPLOAD_CHUNK_BYTES,
      Math.max(MIN_UPLOAD_CHUNK_BYTES, Math.round(bytesPerSecond * remainingSeconds))
    );
  }
  return totalSent;
}

// Sums live byte counts across N concurrent streams and reports the
// combined Mbps measured over just the trailing LIVE_WINDOW_MS (see
// createRollingThroughput), so the gauge tracks real fluctuation — Starlink
// bufferbloat, weather fade, contention — instead of a since-start average
// that gets flatter the longer the test runs. Also exposes elapsedSeconds so
// the caller can compute a stable final Mbps across the whole run, from the
// same clock used for the live readings.
function makeAggregateProgress(streamCount: number, onCombined: (mbps: number) => void) {
  const start = performance.now();
  const bytesByStream = new Array(streamCount).fill(0);
  const rolling = createRollingThroughput();
  const elapsedSeconds = () => (performance.now() - start) / 1000;
  const report = (streamIndex: number, bytes: number) => {
    bytesByStream[streamIndex] = bytes;
    const totalBytes = bytesByStream.reduce((a, b) => a + b, 0);
    onCombined(rolling.record(performance.now(), totalBytes));
  };
  return { report, elapsedSeconds };
}

export default function SpeedTestRunner() {
  const { t, locale } = usePortalI18n();
  const [sharing, setSharing] = useState(false);
  const st = t.starlink.speedTest;
  const [phase, setPhase] = useState<Phase>("idle");
  const [ping, setPing] = useState<number | null>(null);
  const [pingLive, setPingLive] = useState(0);
  const [download, setDownload] = useState<number | null>(null);
  const [downloadLive, setDownloadLive] = useState(0);
  const [upload, setUpload] = useState<number | null>(null);
  const [uploadLive, setUploadLive] = useState(0);

  const running = phase === "ping" || phase === "download" || phase === "upload";

  async function measureDownload(): Promise<number> {
    const { report, elapsedSeconds } = makeAggregateProgress(TEST_RUNS, setDownloadLive);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TEST_DURATION_MS);
    try {
      const totals = await Promise.all(
        Array.from({ length: TEST_RUNS }, (_, i) =>
          measureDownloadOnce(i, (bytes) => report(i, bytes), controller.signal)
        )
      );
      return computeMbps(
        totals.reduce((a, b) => a + b, 0),
        elapsedSeconds()
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  async function measureUpload(): Promise<number> {
    const { report, elapsedSeconds } = makeAggregateProgress(TEST_RUNS, setUploadLive);
    const deadline = performance.now() + TEST_DURATION_MS;
    const totals = await Promise.all(
      Array.from({ length: TEST_RUNS }, (_, i) => measureUploadOnce(deadline, (bytes) => report(i, bytes)))
    );
    return computeMbps(
      totals.reduce((a, b) => a + b, 0),
      elapsedSeconds()
    );
  }

  // Render the share image as soon as the results are in, so the tap can go
  // straight to the share sheet: iOS Safari refuses navigator.share() if the
  // tap is followed by a long await (fonts, logo, JPEG encoding).
  const shareImage = useRef<Promise<Blob> | null>(null);
  useEffect(() => {
    shareImage.current = null;
    if (phase !== "done" || ping === null || download === null || upload === null) return;
    const p = renderResultImage(
      { ping, download, upload },
      { title: st.shareTitle, ping: st.ping, download: st.downloadLabel, upload: st.uploadLabel, locale }
    );
    p.catch(() => undefined);
    shareImage.current = p;
  }, [phase, ping, download, upload, st, locale]);

  async function shareResults() {
    const p = shareImage.current;
    if (!p) return;
    setSharing(true);
    try {
      await deliverResultImage(await p);
    } catch {
      // Nothing useful to show; the button simply becomes clickable again.
    } finally {
      setSharing(false);
    }
  }

  async function runTest() {
    setPhase("ping");
    setPing(null);
    setPingLive(0);
    setDownload(null);
    setDownloadLive(0);
    setUpload(null);
    setUploadLive(0);
    try {
      setPing(await measurePing(setPingLive));
      setPhase("download");
      setDownload(await measureDownload());
      setPhase("upload");
      setUpload(await measureUpload());
      setPhase("done");
    } catch {
      setPhase("error");
    }
  }

  // What the dial shows: the live phase, or the download result once done.
  const dialSpeed =
    phase === "download" ? (download ?? downloadLive) : phase === "upload" ? (upload ?? uploadLive) : phase === "done" ? (download ?? 0) : 0;
  const centerLabel = phase === "upload" ? st.uploadLabel : st.downloadLabel;

  return (
    <div className="flex w-full flex-col items-center text-center">
      <SpeedGauge mode={phase} speed={dialSpeed}>
        {phase === "idle" || phase === "error" ? (
          <button
            type="button"
            onClick={runTest}
            className="st-start group relative flex h-32 w-32 items-center justify-center rounded-full bg-gradient-to-br from-brand-blue to-[#22d3ee] text-white shadow-lg shadow-brand-blue/30 outline-offset-4 transition-transform duration-300 hover:scale-105 active:scale-95"
          >
            <span className="st-start-ring absolute inset-0 rounded-full border-2 border-brand-blue/50" />
            <span className="st-start-ring absolute inset-0 rounded-full border-2 border-brand-blue/50 [animation-delay:1.2s]" />
            <span className="relative px-3 text-base font-bold uppercase leading-tight tracking-wide">
              {phase === "error" ? st.testAgain : st.start}
            </span>
          </button>
        ) : phase === "ping" ? (
          <div key="ping" className="st-fade-up relative flex flex-col items-center">
            <span className="st-ripple absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-brand-blue/40" />
            <span className="st-ripple absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-brand-blue/40 [animation-delay:0.6s]" />
            <span className="st-ripple absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-brand-blue/40 [animation-delay:1.2s]" />
            <Activity size={20} className="relative text-brand-blue" />
            <EasedText
              value={pingLive}
              format={(v) => (v > 0 ? Math.round(v).toString() : "—")}
              className="relative mt-1 text-5xl font-bold tabular-nums tracking-tight text-brand-dark dark:text-white"
            />
            <span className="relative text-xs font-medium uppercase tracking-widest text-brand-gray dark:text-white/60">
              ms · {st.pingHint}
            </span>
          </div>
        ) : (
          <div key={phase === "done" ? "done" : phase} className="st-fade-up flex flex-col items-center">
            {phase === "upload" ? (
              <ArrowUp size={20} className="text-brand-red" />
            ) : (
              <ArrowDown size={20} className="text-brand-blue" />
            )}
            <EasedText
              value={dialSpeed}
              format={(v) => formatSpeed(v).value}
              className="mt-1 text-5xl font-bold tabular-nums tracking-tight text-brand-dark dark:text-white sm:text-6xl"
            />
            <span className="text-xs font-medium uppercase tracking-widest text-brand-gray dark:text-white/60">
              {formatSpeed(dialSpeed).unit} · {centerLabel}
            </span>
          </div>
        )}
      </SpeedGauge>

      <div className="mt-2 grid w-full max-w-xl grid-cols-3 gap-2 sm:gap-3">
        <ResultCard
          icon={<Activity size={16} />}
          label={st.ping}
          unit="ms"
          state={phase === "ping" ? "active" : ping !== null ? "done" : "waiting"}
          value={ping ?? pingLive}
          format={(v) => Math.round(v).toString()}
          accent="#626fda"
        />
        <ResultCard
          icon={<ArrowDown size={16} />}
          label={st.downloadLabel}
          unit="Mbps"
          state={phase === "download" ? "active" : download !== null ? "done" : "waiting"}
          value={download ?? downloadLive}
          format={(v) => formatSpeed(v).value}
          unitFor={(v) => formatSpeed(v).unit}
          accent="#22d3ee"
          durationMs={TEST_DURATION_MS}
        />
        <ResultCard
          icon={<ArrowUp size={16} />}
          label={st.uploadLabel}
          unit="Mbps"
          state={phase === "upload" ? "active" : upload !== null ? "done" : "waiting"}
          value={upload ?? uploadLive}
          format={(v) => formatSpeed(v).value}
          unitFor={(v) => formatSpeed(v).unit}
          accent="#e3484f"
          durationMs={TEST_DURATION_MS}
        />
      </div>

      <div className="mt-6 flex min-h-11 items-center justify-center">
        {running ? (
          <p className="flex items-center gap-2 text-sm font-medium text-brand-gray dark:text-white/60">
            <span className="st-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            {st.testing}
          </p>
        ) : phase === "done" ? (
          <div className="st-fade-up flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={shareResults}
              disabled={sharing}
              className="flex items-center gap-2 rounded-full bg-gradient-to-r from-brand-blue to-[#22d3ee] px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-brand-blue/25 transition-transform hover:scale-[1.03] active:scale-95 disabled:opacity-60"
            >
              <Download size={15} />
              {sharing ? st.sharing : st.share}
            </button>
            <button
              type="button"
              onClick={runTest}
              className="flex items-center gap-2 rounded-full border border-black/10 px-6 py-2.5 text-sm font-semibold text-brand-dark transition-colors hover:bg-black/5 dark:border-white/15 dark:text-white dark:hover:bg-white/10"
            >
              <RotateCcw size={15} />
              {st.testAgain}
            </button>
          </div>
        ) : null}
      </div>

      {phase === "error" && <p className="mt-1 text-sm text-brand-red">{st.error}</p>}

      <p className="mt-4 max-w-sm text-xs text-brand-gray dark:text-white/60">{st.disclaimer}</p>
    </div>
  );
}

// A number that glides to its value instead of flickering through every
// progress callback. Writes the text node directly each frame.
function EasedText({ value, format, className }: { value: number; format: (v: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEased(value, (v) => {
    if (ref.current) ref.current.textContent = format(v);
  });
  return <span ref={ref} className={className} />;
}

function ResultCard({
  icon,
  label,
  unit,
  unitFor,
  state,
  value,
  format,
  accent,
  durationMs,
}: {
  icon: React.ReactNode;
  label: string;
  unit: string;
  unitFor?: (v: number) => string;
  state: "waiting" | "active" | "done";
  value: number;
  format: (v: number) => string;
  accent: string;
  // Fixed-length phases fill their bar over this time; others shimmer.
  durationMs?: number;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-white p-3 text-left transition-all duration-500 dark:bg-brand-dark-2 sm:p-4 ${
        state === "active"
          ? "-translate-y-0.5 border-transparent shadow-lg"
          : "border-black/5 dark:border-white/10"
      }`}
      style={state === "active" ? { boxShadow: `0 10px 30px -12px ${accent}66, 0 0 0 1.5px ${accent}` } : undefined}
    >
      <div className="flex items-center justify-between">
        <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-brand-gray dark:text-white/60 sm:text-xs">
          <span className="shrink-0" style={{ color: accent }}>{icon}</span>
          <span className="truncate">{label}</span>
        </span>
        {state === "done" && (
          <span className="help-sent-pop-in flex h-4 w-4 items-center justify-center rounded-full bg-status-good text-white">
            <Check size={10} strokeWidth={3} />
          </span>
        )}
      </div>
      <p className="mt-1.5 flex items-baseline gap-1">
        {state === "waiting" ? (
          <span className="text-xl font-bold text-brand-dark/25 dark:text-white/20 sm:text-2xl">—</span>
        ) : (
          <>
            <EasedText value={value} format={format} className="text-xl font-bold tabular-nums text-brand-dark dark:text-white sm:text-2xl" />
            <span className="text-[11px] text-brand-gray dark:text-white/60">{unitFor ? unitFor(value) : unit}</span>
          </>
        )}
      </p>

      {state === "active" && (
        <span className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-black/5 dark:bg-white/10">
          <span
            className={durationMs ? "st-fill block h-full origin-left" : "st-shimmer block h-full w-1/3"}
            style={{ background: accent, ...(durationMs ? { animationDuration: `${durationMs}ms` } : {}) }}
          />
        </span>
      )}
    </div>
  );
}
