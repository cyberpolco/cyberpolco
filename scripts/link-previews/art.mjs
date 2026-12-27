// The illustrations, on a 600 x 600 canvas. Everything is drawn like the
// fingerprint in the logo: thick rounded lines, nested, with breaks in them.
const W = 22;
export const RED = "#e3484f", BLUE = "#626fda", YELLOW = "#e69c3f", NAVY = "#0f1220", WHITE = "#ffffff";

// Break patterns, as percentages of the line's length: drawn, gap, drawn, gap...
const B = { none: "", a: "62 7 4 7 20 0", b: "30 8 62 0", c: "78 8 14 0", d: "46 9 3 9 33 0" };

const line = (d, col, br = "none", w = W, extra = "") =>
  `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${B[br] ? `pathLength="100" stroke-dasharray="${B[br]}"` : ""} ${extra}/>`;
const fill = (d, col) => `<path d="${d}" fill="${col}" stroke="${col}" stroke-width="12" stroke-linejoin="round"/>`;
const dot = (x, y, r, col) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/>`;
const circ = (x, y, r) => `M${x} ${y - r} A${r} ${r} 0 1 1 ${x - 0.01} ${y - r}`;
const rect = (x, y, w, h, r) =>
  `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`;
const arch = (x, r, top, bottom) => `M${x - r} ${bottom} V${top} A${r} ${r} 0 0 1 ${x + r} ${top} V${bottom}`;
// Arc of radius r around (x, y), from angle a to b in degrees, 0 = up, clockwise.
const arc = (x, y, r, a, b) => {
  const pt = (t) => `${x + r * Math.sin((t * Math.PI) / 180)} ${y - r * Math.cos((t * Math.PI) / 180)}`;
  return `M${pt(a)} A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${pt(b)}`;
};
// Shrinks a path of absolute M/L/C commands towards (cx, cy).
const shrink = (d, s, cx, cy) => {
  let i = 0;
  return d.replace(/-?\d+(\.\d+)?/g, (n) => { const c = i++ % 2 ? cy : cx; return String(c + (n - c) * s); });
};
const star = (x, y, r) =>
  "M" + Array.from({ length: 10 }, (_, i) => {
    const q = i % 2 ? r * 0.48 : r, t = (i * Math.PI) / 5;
    return `${x + q * Math.sin(t)} ${y - q * Math.cos(t)}`;
  }).join(" L") + " Z";

const SHIELD = "M300 30 C370 80 450 102 530 104 L530 300 C530 430 430 520 300 572 C170 520 70 430 70 300 L70 104 C150 102 230 80 300 30 Z";
const HEART = "M300 550 C120 430 36 325 36 210 C36 115 105 55 180 55 C235 55 275 82 300 125 C325 82 365 55 420 55 C495 55 564 115 564 210 C564 325 480 430 300 550 Z";

export const ART = {
  lock: () => `<image href="lock.png" x="77" y="0" width="446" height="600" preserveAspectRatio="xMidYMid meet"/>`,

  people: () => [
    dot(300, 130, 58, WHITE),
    line(arch(300, 116, 350, 760), WHITE, "a"), line(arch(300, 72, 350, 760), WHITE, "b"), line(arch(300, 28, 350, 760), WHITE),
    dot(78, 262, 44, YELLOW),
    line(arch(78, 72, 420, 760), YELLOW, "c"), line(arch(78, 28, 420, 760), YELLOW),
    dot(522, 262, 44, NAVY),
    line(arch(522, 72, 420, 760), NAVY, "b"), line(arch(522, 28, 420, 760), NAVY),
  ].join(""),

  grid: () => {
    const w = 15, cell = (i, s) => `<g transform="translate(${(i % 2) * 300 + 45} ${Math.floor(i / 2) * 205 + 5})">${s}</g>`;
    return [
      line("M100 10 C125 28 150 34 178 35 L178 90 C178 130 145 158 100 176 C55 158 22 130 22 90 L22 35 C50 34 75 28 100 10 Z", RED, "c", w) + line("M70 92 L93 114 L132 72", RED, "none", w),
      fill("M100 30 L190 72 L100 114 L10 72 Z", YELLOW) + line("M42 112 V138 C62 170 138 170 158 138 V112", YELLOW, "none", w),
      line("M62 45 L12 95 L62 145", BLUE, "none", w) + line("M138 45 L188 95 L138 145", BLUE, "none", w) + line("M116 30 L84 160", WHITE, "none", w),
      line(arc(100, 150, 132, -46, 46), RED, "c", w) + line(arc(100, 150, 88, -46, 46), RED, "none", w) + line(arc(100, 150, 44, -46, 46), RED, "none", w) + dot(100, 150, 13, WHITE),
      line(rect(16, 18, 168, 62, 16), YELLOW, "c", w) + line(rect(16, 108, 168, 62, 16), YELLOW, "b", w) + dot(50, 49, 9, WHITE) + dot(50, 139, 9, WHITE) + line("M90 49 H146 M90 139 H146", YELLOW, "none", 11),
      line(circ(100, 94, 80), BLUE, "a", w) + fill("M80 60 L134 94 L80 128 Z", WHITE),
    ].map((s, i) => cell(i, s)).join("");
  },

  shield: () => [
    line(SHIELD, BLUE, "a"), line(shrink(SHIELD, 0.8, 300, 290), BLUE, "d"), line(shrink(SHIELD, 0.6, 300, 290), BLUE, "c"),
    dot(300, 250, 44, YELLOW), fill("M286 270 L314 270 L330 360 L270 360 Z", YELLOW),
  ].join(""),

  book: () => {
    const page = (y, i) => `M${300 - i} ${y + 30} C240 ${y - 18} 150 ${y - 26} 74 ${y - 6}`;
    const side = (col) => [line("M300 270 C230 218 120 212 26 238 V520 C120 494 230 500 300 556", col), line(page(330, 52), col, "b"), line(page(385, 52), col, "c"), line(page(440, 52), col, "d")].join("");
    return [
      side(NAVY), `<g transform="translate(600 0) scale(-1 1)">${side(NAVY)}</g>`, line("M300 270 V556", NAVY),
      line(arc(300, 195, 154, -48, 48), RED, "c"), line(arc(300, 195, 104, -48, 48), RED, "b"), line(arc(300, 195, 54, -48, 48), RED), dot(300, 190, 20, RED),
    ].join("");
  },

  cap: () => [
    line("M130 300 V430 C150 545 450 545 470 430 V300", NAVY, "c"), line("M176 330 V418 C196 490 404 490 424 418 V330", NAVY, "b"), line("M222 350 V404 C242 440 358 440 378 404 V350", NAVY),
    fill("M300 70 L585 205 L300 340 L15 205 Z", NAVY),
    line("M300 118 L484 205 L300 292 L116 205 Z", YELLOW, "a", 14),
    line("M300 205 L548 226 V400", RED), dot(548, 415, 24, RED), line("M530 450 V500 M566 450 V500", RED, "none", 16),
  ].join(""),

  code: () => [
    line(rect(20, 70, 560, 430, 44), WHITE, "a"), line("M20 170 H580", WHITE),
    dot(78, 121, 13, YELLOW), dot(122, 121, 13, WHITE), dot(166, 121, 13, NAVY),
    line("M190 245 L105 335 L190 425", NAVY), line("M345 245 L430 335 L345 425", NAVY), line("M300 235 L236 435", WHITE),
    `<path d="M420 350 L590 420 L516 450 L482 526 Z" fill="${YELLOW}" stroke="${BLUE}" stroke-width="40" stroke-linejoin="round" paint-order="stroke"/>` + fill("M420 350 L590 420 L516 450 L482 526 Z", YELLOW),
  ].join(""),

  dish: () => [
    line("M205 420 L120 575 M205 420 L300 575 M80 578 H340", NAVY),
    `<g transform="translate(236 350) rotate(42)">` + [
      `<path d="M-190 0 A190 190 0 0 0 190 0 Z" fill="${WHITE}" stroke="${WHITE}" stroke-width="22" stroke-linejoin="round"/>`,
      line("M-142 22 A144 144 0 0 0 142 22", BLUE, "d", 16), line("M-98 22 A102 102 0 0 0 98 22", BLUE, "c", 16), line("M-54 22 A62 62 0 0 0 54 22", BLUE, "none", 16),
      line("M0 0 V-86", WHITE), dot(0, -98, 27, YELLOW),
      line(arc(0, -98, 74, -44, 44), YELLOW), line(arc(0, -98, 124, -44, 44), YELLOW, "c"), line(arc(0, -98, 174, -44, 44), YELLOW, "b"), line(arc(0, -98, 224, -44, 44), YELLOW, "d"),
    ].join("") + `</g>`,
  ].join(""),

  rack: () => {
    const unit = (y, br, led) => line(rect(30, y, 540, 112, 30), YELLOW, br) + dot(92, y + 56, 15, led) + dot(140, y + 56, 15, WHITE) + line(`M250 ${y + 56} H500`, YELLOW, "b", 18);
    return [
      line("M110 232 H490", WHITE), line(arc(300, 232, 168, -90, 90), WHITE, "a"), line(arc(300, 232, 122, -90, 90), WHITE, "c"),
      dot(300, 196, 62, RED), dot(300, 196, 26, NAVY), dot(318, 178, 9, WHITE),
      unit(300, "c", RED), unit(450, "a", BLUE),
    ].join("");
  },

  clapper: () => [
    line(rect(40, 230, 520, 330, 40), WHITE, "a"),
    `<g transform="rotate(-13 50 190)">` + `<rect x="40" y="112" width="520" height="80" rx="20" fill="${NAVY}"/>` + [110, 230, 350, 470].map((x) => `<path d="M${x} 112 h52 l-40 80 h-52 Z" fill="${WHITE}"/>`).join("") + `</g>`,
    line("M228 300 L400 395 L228 490 Z", WHITE), fill("M270 366 L326 395 L270 424 Z", YELLOW),
  ].join(""),

  briefcase: () => [
    line("M190 190 V130 Q190 60 260 60 H340 Q410 60 410 130 V190", WHITE), line("M236 190 V146 Q236 106 276 106 H324 Q364 106 364 146 V190", WHITE),
    line(rect(20, 190, 560, 370, 54), WHITE, "a"),
    line("M66 300 C180 372 420 372 534 300", WHITE, "none"), line("M66 354 C180 426 420 426 534 354", WHITE, "d"), line("M66 408 C180 480 420 480 534 408", WHITE, "c"), line("M110 482 C220 522 380 522 490 482", WHITE, "b"),
    `<rect x="252" y="296" width="96" height="116" rx="26" fill="${NAVY}" stroke="${RED}" stroke-width="20"/>`, dot(300, 342, 15, YELLOW), line("M300 346 V374", YELLOW, "none", 14),
  ].join(""),

  medal: () => [
    fill("M120 10 L250 10 L330 190 L220 230 Z", RED), fill("M480 10 L350 10 L270 190 L380 230 Z", NAVY),
    `<circle cx="300" cy="380" r="205" fill="${YELLOW}"/>`,
    line(circ(300, 380, 190), NAVY, "a"), line(circ(300, 380, 146), NAVY, "d"), dot(300, 380, 112, NAVY), fill(star(300, 384, 66), WHITE),
  ].join(""),

  article: () => [
    `<rect x="150" y="20" width="420" height="530" rx="40" fill="${NAVY}" transform="rotate(7 360 285)"/>`,
    `<rect x="50" y="40" width="430" height="540" rx="40" fill="${WHITE}"/>`,
    `<rect x="100" y="92" width="330" height="170" rx="22" fill="${RED}"/>`,
    fill("M150 226 L215 140 L280 226 Z", WHITE), line("M290 226 L332 172 L374 226 Z", WHITE, "none", 12),
    line("M112 318 H400", NAVY, "none", 28), line("M112 384 H418", BLUE, "b", 20), line("M112 436 H418", BLUE, "a", 20), line("M112 488 H418", BLUE, "c", 20), line("M112 540 H270", BLUE, "none", 20),
  ].join(""),

  bubbles: () => {
    const big = "M80 30 L470 30 C510 30 530 50 530 90 L530 300 C530 340 510 360 470 360 L210 360 L110 450 L110 360 L80 360 C40 360 20 340 20 300 L20 90 C20 50 40 30 80 30 Z";
    return [
      line(big, RED), line("M92 112 H458", RED, "b"), line("M92 170 H458", RED, "d"), line("M92 228 H400", RED, "c"), line("M92 286 H300", RED),
      `<path d="M330 300 H530 Q580 300 580 350 V470 Q580 520 530 520 L530 588 L450 520 H330 Q280 520 280 470 V350 Q280 300 330 300 Z" fill="${YELLOW}" stroke="${NAVY}" stroke-width="44" stroke-linejoin="round" paint-order="stroke"/>`,
      dot(360, 410, 19, NAVY), dot(430, 410, 19, NAVY), dot(500, 410, 19, NAVY),
    ].join("");
  },

  heart: () => [
    line(HEART, WHITE, "a"), line(shrink(HEART, 0.81, 300, 285), WHITE, "d"), line(shrink(HEART, 0.62, 300, 285), WHITE, "c"),
    fill(shrink(HEART, 0.38, 300, 285), YELLOW),
  ].join(""),

  certificate: () => [
    line(rect(20, 60, 560, 400, 40), WHITE, "c"), line("M100 150 H400", RED, "none", 28), line("M100 222 H480", BLUE, "b"), line("M100 280 H340", BLUE, "d"), line("M100 338 H270", BLUE),
    `<path d="M385 450 V585 L440 548 L495 585 V450 Z" fill="${RED}" stroke="${NAVY}" stroke-width="36" stroke-linejoin="round" paint-order="stroke"/>`,
    `<circle cx="440" cy="400" r="128" fill="${NAVY}"/>`, line(circ(440, 400, 104), YELLOW, "a"), dot(440, 400, 74, YELLOW), line("M406 402 L431 427 L476 377", NAVY, "none", 20),
  ].join(""),

  scales: () => {
    const pan = (x, y, col) => line(`M${x} ${y - 170} L${x - 92} ${y} M${x} ${y - 170} L${x + 92} ${y}`, WHITE, "none", 14) +
      line(`M${x - 112} ${y} H${x + 112} A112 112 0 0 1 ${x - 112} ${y} Z`, col) + line(`M${x - 66} ${y + 34} A72 72 0 0 0 ${x + 66} ${y + 34}`, col, "c", 18);
    return [line("M300 70 V540", WHITE), line("M130 122 H470", WHITE), dot(300, 60, 36, YELLOW), line("M190 560 H410", WHITE), pan(130, 300, RED), pan(470, 300, BLUE)].join("");
  },
};
