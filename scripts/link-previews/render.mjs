// Draws the image shown when a page's link is shared, in French and English,
// into public/images/link-previews. Needs Google Chrome.
//   node scripts/link-previews/render.mjs
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { ART, BLUE, NAVY, RED, WHITE, YELLOW } from "./art.mjs";
import { PAGES } from "./pages.mjs";

const [WIDTH, HEIGHT] = [1200, 630];
const ROOT = path.resolve(import.meta.dirname, "../..");
const OUT = path.join(ROOT, "public/images/link-previews");
const GROUNDS = {
  navy: { bg: NAVY, text: WHITE, sub: "#c3c9f3", tri: "rgba(255,255,255,.04)" },
  blue: { bg: BLUE, text: WHITE, sub: WHITE, tri: "rgba(15,18,32,.08)" },
  yellow: { bg: YELLOW, text: NAVY, sub: NAVY, tri: "rgba(15,18,32,.07)" },
  red: { bg: RED, text: WHITE, sub: WHITE, tri: "rgba(15,18,32,.08)" },
};

const tmp = mkdtempSync(path.join(process.env.CLAUDE_JOB_DIR ? `${process.env.CLAUDE_JOB_DIR}/tmp` : tmpdir(), "previews-"));

/** The red padlock alone, cut out of the logo. */
async function cutOutLock() {
  const box = { left: 285, top: 208, width: 430, height: 540 };
  const { data, info } = await sharp(path.join(ROOT, "public/images/logo-mark.png")).extract(box).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const y = Math.floor(i / 4 / info.width) / info.height;
    const isRed = r - g > 12 && g - b < 25;
    data[i + 3] = isRed ? Math.min(255, Math.round(((r - g) / 140) * 255)) : 0;
    // One smooth gradient, so the soft edges keep no trace of the black behind.
    [data[i], data[i + 1], data[i + 2]] = [240 - 45 * y, 85 - 53 * y, 95 - 57 * y];
  }
  await sharp(data, { raw: info }).png().toFile(path.join(tmp, "lock.png"));
}

const FONTS = [500, 600, 700].map((w) =>
  `@font-face{font-family:Poppins;font-weight:${w};src:url(data:font/ttf;base64,${readFileSync(path.join(import.meta.dirname, `fonts/Poppins-${w}.ttf`), "base64")})}`).join("");

/** Runs Chrome until it says the image is written: it can take long to quit by itself. */
const screenshot = (args) =>
  new Promise((resolve, reject) => {
    const chrome = spawn("google-chrome", args, { stdio: ["ignore", "ignore", "pipe"] });
    let log = "", written = false;
    const timer = setTimeout(() => chrome.kill(), 90_000);
    chrome.stderr.on("data", (chunk) => {
      log += chunk;
      if (!written && log.includes("written to file")) { written = true; chrome.kill(); }
    });
    chrome.on("error", reject);
    chrome.on("close", () => { clearTimeout(timer); if (written && /fonts 500loaded,600loaded,700loaded/.test(log)) resolve(); else reject(new Error(`Chrome made no image, or without its fonts:\n${log}`)); });
  });

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
// Keeps hyphenated words ("Contactez-nous") on one line.
const words = (s) => esc(s).replace(/\S+-\S+/g, '<span style="white-space:nowrap">$&</span>');

function card(page, locale) {
  const g = GROUNDS[page.ground];
  const [title, sub] = page[locale];
  // The two triangles of the logo's background.
  const tri = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="104"><g fill="${g.tri}"><path d="M30 14 L54 54 H6 Z"/><path d="M90 66 L114 106 H66 Z"/></g><g fill="none" stroke="${g.tri}" stroke-width="5"><path d="M90 50 L112 14 H68 Z"/><path d="M30 100 L52 64 H8 Z"/></g></svg>`;
  return `<section style="background:${g.bg} url('data:image/svg+xml,${encodeURIComponent(tri)}');color:${g.text}">
    <div class="text"><h1>${words(title)}</h1>${sub ? `<p style="color:${g.sub}">${esc(sub)}</p>` : ""}</div>
    <div class="brand"><img src="logo.png"><span>cyberpolco.com</span></div>
    <svg class="art" viewBox="0 0 600 600">${ART[page.art]()}</svg></section>`;
}

const html = (locale) => `<!doctype html><meta charset="utf-8"><style>${FONTS}
*{margin:0;box-sizing:border-box}body{width:${WIDTH}px;font-family:Poppins}
section{position:relative;width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden}
.text{position:absolute;left:64px;top:64px;width:530px}
h1{font-size:84px;line-height:1.06;font-weight:700;letter-spacing:-.025em;text-wrap:balance}
p{margin-top:24px;font-size:33px;line-height:1.3;font-weight:500;text-wrap:balance}
.brand{position:absolute;left:64px;bottom:52px;display:flex;align-items:center;gap:20px;font-size:28px;font-weight:600}
.brand img{width:84px;height:84px}
.art{position:absolute;right:56px;top:55px;width:520px;height:520px;overflow:visible}
</style>${Object.values(PAGES).map((p) => card(p, locale)).join("")}
<script>document.fonts.ready.then(()=>{for(const t of document.querySelectorAll(".text")){const h=t.firstChild;let s=84;while((h.scrollWidth>t.clientWidth||t.offsetHeight>390)&&s>40)h.style.fontSize=--s+"px"}
if([...document.fonts].some((f)=>f.status!=="loaded"))document.body.innerHTML="Poppins did not load";console.log("fonts",[...document.fonts].map((f)=>f.weight+f.status).join())})</script>`;

try {
  await cutOutLock();
  await sharp(path.join(ROOT, "public/images/logo-mark.png")).resize(168, 168, { fit: "contain", background: "#0000" }).png().toFile(path.join(tmp, "logo.png"));
  const keys = Object.keys(PAGES);
  // One language at a time: two Chromes at once overload a small laptop.
  for (const locale of ["fr", "en"]) {
    const [file, shot] = [path.join(tmp, `${locale}.html`), path.join(tmp, `${locale}.png`)];
    writeFileSync(file, html(locale));
    await screenshot(["--headless", "--enable-logging=stderr", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--disable-background-networking", "--disable-component-update", `--user-data-dir=${tmp}/chrome-${locale}`, "--virtual-time-budget=2000", `--window-size=${WIDTH},${HEIGHT * keys.length}`, `--screenshot=${shot}`, `file://${file}`]);
    mkdirSync(path.join(OUT, locale), { recursive: true });
    for (const [i, key] of keys.entries()) {
      // Under 300 KB, or WhatsApp may leave the image out.
      await sharp(shot).extract({ left: 0, top: i * HEIGHT, width: WIDTH, height: HEIGHT }).png({ palette: true, colours: 128 }).toFile(path.join(OUT, locale, `${key}.png`));
    }
  }
} finally {
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
