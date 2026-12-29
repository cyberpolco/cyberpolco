import { formatSpeed, speedToFraction } from "./SpeedGauge";
import { SITE_TIME_ZONE } from "@/lib/utils/date-format";

// Renders the finished speed test (dial stopped on the download result, the
// three result cards, and a "Powered by cyberpolco.com" banner) straight onto
// a canvas, then downloads it as a JPEG under MAX_BYTES. Drawing it ourselves
// rather than screenshotting the DOM keeps the output identical across
// browsers (DOM-capture libraries mangle SVG gradients and modern CSS colors)
// and lets the brand banner exist only in the image.

const MAX_BYTES = 500 * 1024;
const W = 1080;
const H = 1350;

const STOPS = [0, 1, 5, 10, 25, 50, 100, 250, 500];
const SEGMENTS = STOPS.length - 1;
const TICKS = SEGMENTS * 5;
const START_DEG = 135;
const SWEEP_DEG = 270;

const BLUE = "#626fda";
const CYAN = "#22d3ee";
const RED = "#e3484f";
const GREEN = "#0ca30c";
const FONT = '"Poppins", ui-sans-serif, system-ui, sans-serif';

export type ShareLabels = {
  title: string;
  ping: string;
  download: string;
  upload: string;
  locale: string;
};

export type ShareResults = { ping: number; download: number; upload: number };

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawDial(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number, mbps: number, dark: boolean, label: string) {
  const R = 116 * scale;
  const f = speedToFraction(mbps);
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const pt = (deg: number, r: number) => ({ x: cx + r * Math.cos(rad(deg)), y: cy + r * Math.sin(rad(deg)) });

  // Halo
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.3);
  halo.addColorStop(0, `${BLUE}38`);
  halo.addColorStop(0.55, `${CYAN}14`);
  halo.addColorStop(1, "transparent");
  ctx.fillStyle = halo;
  ctx.fillRect(cx - R * 1.4, cy - R * 1.4, R * 2.8, R * 2.8);

  // Orbit rings
  ctx.save();
  ctx.lineWidth = 1.5 * scale;
  ctx.strokeStyle = `${BLUE}4d`;
  ctx.setLineDash([2 * scale, 10 * scale]);
  ctx.beginPath();
  ctx.arc(cx, cy, R + 24 * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.lineCap = "round";
  // Track
  ctx.lineWidth = 14 * scale;
  ctx.strokeStyle = dark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.06)";
  ctx.beginPath();
  ctx.arc(cx, cy, R, rad(START_DEG), rad(START_DEG + SWEEP_DEG));
  ctx.stroke();

  // Progress + glow
  if (f > 0.002) {
    const grad = ctx.createLinearGradient(cx - R, 0, cx + R, 0);
    grad.addColorStop(0, BLUE);
    grad.addColorStop(1, CYAN);
    const end = rad(START_DEG + SWEEP_DEG * f);
    ctx.strokeStyle = grad;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 30 * scale;
    ctx.beginPath();
    ctx.arc(cx, cy, R, rad(START_DEG), end);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 14 * scale;
    ctx.beginPath();
    ctx.arc(cx, cy, R, rad(START_DEG), end);
    ctx.stroke();
  }

  // Ticks
  const lit = Math.floor(f * TICKS + 0.0001);
  for (let i = 0; i <= TICKS; i++) {
    const deg = START_DEG + (SWEEP_DEG * i) / TICKS;
    const major = i % 5 === 0;
    const a = pt(deg, R - 18 * scale);
    const b = pt(deg, R - (major ? 28 : 23) * scale);
    ctx.lineWidth = (major ? 2 : 1) * scale;
    ctx.strokeStyle = i <= lit && f > 0 ? CYAN : dark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)";
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Scale labels
  ctx.fillStyle = dark ? "rgba(255,255,255,0.45)" : "rgba(66,66,66,0.7)";
  ctx.font = `500 ${10 * scale}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  STOPS.forEach((stop, i) => {
    const p = pt(START_DEG + (SWEEP_DEG * i) / SEGMENTS, R - 42 * scale);
    ctx.fillText(String(stop), p.x, p.y);
  });

  // Knob
  if (f > 0.002) {
    const p = pt(START_DEG + SWEEP_DEG * f, R);
    ctx.fillStyle = `${CYAN}40`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 15 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = dark ? "#0f1220" : "#ffffff";
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Center readout
  const { value, unit } = formatSpeed(mbps);
  ctx.fillStyle = BLUE;
  ctx.font = `700 ${22 * scale}px ${FONT}`;
  ctx.fillText("↓", cx, cy - 46 * scale);
  ctx.fillStyle = dark ? "#ffffff" : "#0f1220";
  ctx.font = `700 ${56 * scale}px ${FONT}`;
  ctx.fillText(value, cx, cy - 4 * scale);
  ctx.fillStyle = dark ? "rgba(255,255,255,0.6)" : "#424242";
  ctx.font = `500 ${11 * scale}px ${FONT}`;
  ctx.fillText(`${unit} · ${label}`.toUpperCase(), cx, cy + 34 * scale);
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  dark: boolean,
  icon: string,
  label: string,
  value: string,
  unit: string,
  accent: string
) {
  ctx.fillStyle = dark ? "#2f3555" : "#ffffff";
  ctx.strokeStyle = dark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.06)";
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 32);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = accent;
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText(icon, x + 30, y + 46);
  ctx.fillStyle = dark ? "rgba(255,255,255,0.6)" : "#424242";
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText(label.toUpperCase(), x + 66, y + 47, w - 140);

  // Done check
  ctx.fillStyle = GREEN;
  ctx.beginPath();
  ctx.arc(x + w - 38, y + 46, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x + w - 45, y + 46);
  ctx.lineTo(x + w - 40, y + 51);
  ctx.lineTo(x + w - 31, y + 41);
  ctx.stroke();

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = dark ? "#ffffff" : "#0f1220";
  ctx.font = `700 60px ${FONT}`;
  ctx.fillText(value, x + 30, y + h - 36);
  const vw = ctx.measureText(value).width;
  ctx.fillStyle = dark ? "rgba(255,255,255,0.6)" : "#424242";
  ctx.font = `500 24px ${FONT}`;
  ctx.fillText(unit, x + 30 + vw + 10, y + h - 38);
}

async function encodeUnderLimit(canvas: HTMLCanvasElement): Promise<Blob> {
  let last: Blob | null = null;
  for (const q of [0.92, 0.85, 0.75, 0.65, 0.5, 0.35]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
    if (!blob) break;
    last = blob;
    if (blob.size <= MAX_BYTES) return blob;
  }
  if (!last) throw new Error("encode failed");
  return last;
}

export async function renderResultImage(results: ShareResults, labels: ShareLabels): Promise<Blob> {
  const dark = document.documentElement.classList.contains("dark");
  await Promise.all([
    document.fonts.load(`800 64px "Poppins"`),
    document.fonts.load(`700 60px "Poppins"`),
    document.fonts.load(`600 24px "Poppins"`),
    document.fonts.load(`500 24px "Poppins"`),
  ]).catch(() => undefined);
  const logo = await loadImage("/images/logo-mark.png");

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");

  // Background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, dark ? "#151a2e" : "#ffffff");
  bg.addColorStop(1, dark ? "#0f1220" : "#eef0fb");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Header: logo + title + date
  const logoSize = 84;
  if (logo) ctx.drawImage(logo, 60, 54, logoSize, logoSize * (logo.height / logo.width));
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = dark ? "#ffffff" : "#0f1220";
  ctx.font = `700 44px ${FONT}`;
  ctx.fillText(labels.title, logo ? 166 : 60, 96);
  ctx.fillStyle = dark ? "rgba(255,255,255,0.6)" : "#424242";
  ctx.font = `500 26px ${FONT}`;
  const when = new Intl.DateTimeFormat(labels.locale, { dateStyle: "long", timeStyle: "short", timeZone: SITE_TIME_ZONE }).format(new Date());
  ctx.fillText(when, logo ? 166 : 60, 134);

  // Dial (stopped on the download result, as on screen)
  drawDial(ctx, W / 2, 530, 2.6, results.download, dark, labels.download);

  // Result cards
  const cardY = 860;
  const cardH = 190;
  const gap = 24;
  const cardW = (W - 120 - gap * 2) / 3;
  const dl = formatSpeed(results.download);
  const ul = formatSpeed(results.upload);
  drawCard(ctx, 60, cardY, cardW, cardH, dark, "∿", labels.ping, String(Math.round(results.ping)), "ms", BLUE);
  drawCard(ctx, 60 + cardW + gap, cardY, cardW, cardH, dark, "↓", labels.download, dl.value, dl.unit, CYAN);
  drawCard(ctx, 60 + (cardW + gap) * 2, cardY, cardW, cardH, dark, "↑", labels.upload, ul.value, ul.unit, RED);

  // Brand banner
  const bannerY = 1120;
  const bannerH = 170;
  const band = ctx.createLinearGradient(60, 0, W - 60, 0);
  band.addColorStop(0, BLUE);
  band.addColorStop(1, CYAN);
  ctx.fillStyle = band;
  roundRect(ctx, 60, bannerY, W - 120, bannerH, 36);
  ctx.fill();
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = `600 30px ${FONT}`;
  ctx.fillText("POWERED BY", W / 2, bannerY + 62);
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText("cyberpolco.com", W / 2, bannerY + 132);

  return encodeUnderLimit(canvas);
}

const FILE_NAME = "cpc_speed_test.jpg";

// iPadOS reports itself as a Mac, so also check for touch.
function isIOS(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

// On iPhone/iPad, opens the share sheet (Save Image, WhatsApp, Messages…);
// elsewhere, downloads the file. Safari only allows navigator.share() right
// after a tap, so call this with an already-rendered blob, not after
// awaiting the render.
export async function deliverResultImage(blob: Blob): Promise<void> {
  if (isIOS() && typeof navigator.share === "function") {
    const file = new File([blob], FILE_NAME, { type: "image/jpeg" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (err) {
        // Closing the sheet is a choice, not a failure.
        if (err instanceof DOMException && err.name === "AbortError") return;
        // Otherwise (e.g. the tap's permission expired) fall back to a download.
      }
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = FILE_NAME;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
