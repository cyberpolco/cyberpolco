import {
  PDFDocument,
  degrees,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
  type RGB,
} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import qrcode from "qrcode-generator";
import { POPPINS_REGULAR_TTF_BASE64, POPPINS_SEMIBOLD_TTF_BASE64 } from "@/lib/receipts/fonts";
import { RECEIPT_LOGO_PNG_BASE64 } from "@/lib/receipts/logo";
import { BEBAS_NEUE_TTF_BASE64, PLAYFAIR_DISPLAY_SEMIBOLD_TTF_BASE64 } from "./fonts";
import { HONOURS_LABELS, type Honours } from "./honours";
import type { CertificateSettings } from "./settings";
import { SITE_TIME_ZONE } from "@/lib/utils/date-format";

export type CertificateLocale = "fr" | "en";

export type CertificatePdfInput = {
  number: string;
  /** One page per language, in this order. */
  locales: CertificateLocale[];
  studentName: string;
  courseTitle: Record<CertificateLocale, string>;
  honours: Honours | null;
  durationHours: number | null;
  learningMode: "self_paced" | "classroom" | null;
  teacherName: string;
  issuedAt: Date;
  verifyUrl: Record<CertificateLocale, string>;
  settings: CertificateSettings;
  /** Prints SPECIMEN across the page: previews only. */
  specimen?: boolean;
};

const LABELS = {
  fr: {
    title: "CERTIFICAT DE RÉUSSITE",
    awarded: "Ce certificat est décerné à",
    completed: "pour avoir suivi et réussi le cours",
    hours: (n: number) => `${n} ${n > 1 ? "heures" : "heure"}`,
    modes: { self_paced: "Formation individuelle à son rythme", classroom: "Formation en classe" },
    teacher: "Enseignant(e)",
    issued: "Délivré le",
    number: "Certificat n°",
    scan: "Scannez pour vérifier",
    specimen: "SPÉCIMEN",
  },
  en: {
    title: "CERTIFICATE OF COMPLETION",
    awarded: "This certificate is awarded to",
    completed: "for successfully completing the course",
    hours: (n: number) => `${n} ${n > 1 ? "hours" : "hour"}`,
    modes: { self_paced: "Self-paced learning", classroom: "Classroom learning" },
    teacher: "Teacher",
    issued: "Issued on",
    number: "Certificate no.",
    scan: "Scan to verify",
    specimen: "SPECIMEN",
  },
} as const;

// A4 landscape.
const W = 841.89;
const H = 595.28;

function hex(s: string): RGB {
  const n = parseInt(s, 16);
  return rgb((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}
// Sampled from the logo (public/images/logo-mark.png).
const NAVY = hex("2F3555"); // outer ring
const RED = hex("E34850"); // padlock and fingerprint
const ORANGE = hex("E69C3F"); // "Cyber PolCo"
const BLUE = hex("626FDA"); // "Limit the risk now"
const BLACK = hex("141414"); // centre
const GREY = hex("535353"); // "2024"
const TRIANGLE = hex("F6F7FD"); // the blue, very pale
const WHITE = rgb(1, 1, 1);

type Point = readonly [number, number];
type PathStyle = Omit<NonNullable<Parameters<PDFPage["drawSvgPath"]>[1]>, "x" | "y">;

/** Points use the page's own axes (y up); SVG paths go down, hence the flip. */
function drawPath(page: PDFPage, points: Point[], style: PathStyle, closed = true) {
  const d = `M${points.map(([x, y]) => `${x.toFixed(2)} ${(H - y).toFixed(2)}`).join("L")}${closed ? "Z" : ""}`;
  page.drawSvgPath(d, { x: 0, y: H, ...style });
}

function drawTriangles(page: PDFPage) {
  const column = 44;
  const row = 38;
  for (let r = 0; r * row < H; r++) {
    for (let c = -1; c * column < W + column; c++) {
      const x = c * column + (r % 2 ? column / 2 : 0) + 6;
      const y = r * row + 4;
      if ((c + r) % 2 === 0) {
        drawPath(page, [[x, y], [x + 36, y], [x + 18, y + 31]], { color: TRIANGLE });
      } else {
        drawPath(page, [[x + 2, y + 29], [x + 34, y + 29], [x + 18, y + 2]], { borderColor: TRIANGLE, borderWidth: 3 });
      }
    }
  }
}

/** Fine interlaced curves, as on banknotes: they blur when photocopied. */
function drawSecurityWaves(page: PDFPage) {
  for (let i = 0; i < 14; i++) {
    const points: Point[] = [];
    for (let x = 42; x <= W - 42; x += 4) {
      const u = (x - 42) / (W - 84);
      const swing = Math.sin(u * Math.PI * 4 + i * 0.22) * Math.cos(u * Math.PI * 2 + i * 0.12);
      points.push([x, H / 2 - 8 + swing * (62 - i * 3) + (i - 7) * 5]);
    }
    drawPath(page, points, { borderColor: BLUE, borderWidth: 0.35, borderOpacity: 0.28 }, false);
  }
}

function drawFrame(page: PDFPage) {
  const margin = 15;
  const band = 17;
  const middle = margin + band / 2;
  const box = (inset: number, borderColor: RGB, borderWidth: number) =>
    page.drawRectangle({ x: inset, y: inset, width: W - 2 * inset, height: H - 2 * inset, borderColor, borderWidth });

  box(middle, NAVY, band);
  // Orange braid along the band.
  const start = margin + band;
  const braid = (length: number, at: (along: number, offset: number) => Point) => {
    const waves = Math.round(length / 22);
    for (const phase of [0, Math.PI / 2, Math.PI]) {
      const points: Point[] = [];
      for (let along = 0; along <= length; along += 1.5) {
        points.push(at(along, Math.sin((along / length) * waves * Math.PI * 2 + phase) * 5));
      }
      drawPath(page, points, { borderColor: ORANGE, borderWidth: 0.5, borderOpacity: 0.85 }, false);
    }
  };
  braid(W - 2 * start, (a, o) => [start + a, middle + o]);
  braid(W - 2 * start, (a, o) => [start + a, H - middle + o]);
  braid(H - 2 * start, (a, o) => [middle + o, start + a]);
  braid(H - 2 * start, (a, o) => [W - middle + o, start + a]);
  box(start + 5, ORANGE, 1.1);
  box(start + 9, NAVY, 0.4);

  for (const right of [false, true]) {
    for (const top of [false, true]) {
      const corner = (near: number, far: number, color: RGB) => {
        const at = (a: number, b: number): Point => [right ? W - margin - a : margin + a, top ? H - margin - b : margin + b];
        drawPath(page, [at(near, near), at(far, near), at(near, far)], { color });
      };
      corner(0, 46, NAVY);
      corner(5, 34, ORANGE);
      corner(8, 26, NAVY);
      corner(10.5, 20, RED);
    }
  }
}

// The seal stays metallic gold: preferred to the logo's orange here.
const SEAL = {
  gold: hex("C8923A"),
  light: hex("F0C36B"),
  dark: hex("9A6A1F"),
  navy: hex("2E3654"),
  red: hex("D5363D"),
};

function drawSeal(page: PDFPage, logo: PDFImage, x: number, y: number) {
  for (const [side, color] of [[-1, SEAL.navy], [1, SEAL.red]] as const) {
    const ribbon: Point[] = [[4, -10], [30, -18], [34, -66], [22, -57], [11, -68]];
    drawPath(page, ribbon.map(([dx, dy]): Point => [x + side * dx, y + dy]), { color });
  }
  const star = (tips: number, outer: number, inner: number) =>
    Array.from({ length: tips * 2 }, (_, i): Point => {
      const radius = i % 2 ? inner : outer;
      const angle = (i * Math.PI) / tips;
      return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
    });
  drawPath(page, star(30, 48, 43), { color: SEAL.gold });
  page.drawCircle({ x, y, size: 41, color: SEAL.light });
  page.drawCircle({ x, y, size: 38, borderColor: SEAL.dark, borderWidth: 0.8 });
  drawPath(page, star(48, 36.5, 33), { color: SEAL.gold });
  page.drawImage(logo, { x: x - 29, y: y - 28.7, width: 58, height: 57.4 });
}

function drawQr(page: PDFPage, url: string, x: number, y: number, size: number) {
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  const count = qr.getModuleCount();
  page.drawRectangle({ x: x - 6, y: y - 6, width: size + 12, height: size + 12, color: WHITE, borderColor: ORANGE, borderWidth: 0.7 });
  let d = "";
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1Z`;
  }
  page.drawSvgPath(d, { x, y: y + size, scale: size / count, color: BLACK });
}

/** Same as pdf-kit's: swap what the font can't draw for "?" instead of throwing. */
function safe(font: PDFFont, s: string): string {
  const drawable = new Set(font.getCharacterSet());
  return Array.from(s.normalize("NFC"))
    .map((ch) => (drawable.has(ch.codePointAt(0)!) ? ch : "?"))
    .join("");
}

/** Pure: no database or network, so it can be previewed and tested. */
export async function buildCertificatePdf(input: CertificatePdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(input.number);
  doc.setAuthor(input.settings.companyName);
  const embed = (base64: string) => doc.embedFont(Buffer.from(base64, "base64"), { subset: true });
  const regular = await embed(POPPINS_REGULAR_TTF_BASE64);
  const bold = await embed(POPPINS_SEMIBOLD_TTF_BASE64);
  const poster = await embed(BEBAS_NEUE_TTF_BASE64);
  const serif = await embed(PLAYFAIR_DISPLAY_SEMIBOLD_TTF_BASE64);
  const logo = await doc.embedPng(Buffer.from(RECEIPT_LOGO_PNG_BASE64, "base64"));

  for (const locale of input.locales) {
    const t = LABELS[locale];
    const page = doc.addPage([W, H]);
    // Centred on x, shrunk if it would be wider than maxWidth.
    const text = (s: string, x: number, y: number, size: number, font: PDFFont, color: RGB, maxWidth: number) => {
      const str = safe(font, s);
      const fitted = Math.min(size, (size * maxWidth) / Math.max(font.widthOfTextAtSize(str, size), 1));
      page.drawText(str, { x: x - font.widthOfTextAtSize(str, fitted) / 2, y, size: fitted, font, color });
    };

    drawTriangles(page);
    drawSecurityWaves(page);
    drawFrame(page);

    if (input.specimen) {
      const angle = Math.atan2(H, W);
      const width = bold.widthOfTextAtSize(t.specimen, 105);
      page.drawText(t.specimen, {
        x: W / 2 - (Math.cos(angle) * width) / 2 + Math.sin(angle) * 36,
        y: H / 2 - (Math.sin(angle) * width) / 2 - Math.cos(angle) * 36,
        size: 105,
        font: bold,
        color: NAVY,
        opacity: 0.07,
        rotate: degrees((angle * 180) / Math.PI),
      });
    }

    const middle = W / 2;
    text("Cyber PolCo Academy", middle, 502, 22, bold, NAVY, 600);
    text(t.title, middle, 430, 58, poster, NAVY, 640);
    page.drawRectangle({ x: middle - 32, y: 415, width: 64, height: 3, color: RED });
    text(t.awarded, middle, 383, 12, regular, GREY, 600);
    text(input.studentName, middle, 335, 40, serif, BLACK, 620);
    page.drawLine({ start: { x: middle - 190, y: 320 }, end: { x: middle + 190, y: 320 }, thickness: 0.8, color: ORANGE });
    text(t.completed, middle, 296, 12, regular, GREY, 600);
    text(input.courseTitle[locale], middle, 263, 22, bold, RED, 660);
    const details = [
      input.durationHours ? t.hours(input.durationHours) : null,
      input.learningMode ? t.modes[input.learningMode] : null,
    ].filter(Boolean);
    if (input.honours) text(HONOURS_LABELS[input.honours][locale], middle, 238, 14, bold, BLUE, 600);
    if (details.length) text(details.join("  ·  "), middle, input.honours ? 217 : 235, 10.5, regular, GREY, 600);

    drawSeal(page, logo, middle, 137);

    const signature = (x: number, name: string, role: string) => {
      text(name, x, 136, 11, bold, BLACK, 142);
      page.drawLine({ start: { x: x - 71, y: 128 }, end: { x: x + 71, y: 128 }, thickness: 0.7, color: NAVY });
      text(role, x, 114, 8.5, regular, GREY, 142);
    };
    signature(275, input.teacherName, t.teacher);
    signature(W - 275, input.settings.signatoryName, locale === "fr" ? input.settings.signatoryTitleFr : input.settings.signatoryTitleEn);

    drawQr(page, input.verifyUrl[locale], 92, 105, 70);
    text(t.scan, 127, 86, 8, regular, GREY, 120);

    const date = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: SITE_TIME_ZONE,
    }).format(input.issuedAt);
    const right = W - 127;
    text(t.issued, right, 152, 8.5, regular, GREY, 130);
    text(date, right, 137, 10.5, bold, BLACK, 130);
    text(t.number, right, 114, 8.5, regular, GREY, 130);
    text(input.number, right, 99, 10.5, bold, NAVY, 130);

    const { companyName, address, rccm, email } = input.settings;
    text([companyName, rccm && `RCCM ${rccm}`].filter(Boolean).join("   ·   "), middle, 58, 7.5, bold, NAVY, 700);
    text([address, email, "www.cyberpolco.com"].filter(Boolean).join("   ·   "), middle, 47, 7.5, regular, GREY, 700);
  }
  return doc.save();
}
